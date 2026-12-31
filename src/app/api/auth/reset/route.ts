import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { hashOpaqueToken, hashPassword } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  token: z.string().min(20),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e rivendosjes janë të paplota." }, { status: 400 });
  }

  const reset = await prisma.passwordReset.findUnique({
    where: { tokenHash: hashOpaqueToken(parsed.data.token) },
    include: { user: true },
  });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
    return NextResponse.json({ error: "Lidhja e rivendosjes është e pavlefshme ose ka skaduar." }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: reset.userId },
      data: { passwordHash: await hashPassword(parsed.data.password) },
    }),
    prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    prisma.session.updateMany({
      where: { userId: reset.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await writeAudit({
    clinicId: reset.user.clinicId,
    actorId: reset.user.id,
    action: "PASSWORD_RESET",
    resource: "sessions",
  });

  return NextResponse.json({ ok: true });
}
