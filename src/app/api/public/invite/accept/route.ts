import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/csrf";
import { hashOpaqueToken, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { hitRateLimit } from "@/lib/redis";

const schema = z.object({
  token: z.string().min(20).max(120),
  password: z.string().min(8).max(80),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await hitRateLimit(`invite:${ip}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Shumë tentativa. Provo përsëri më vonë." }, { status: 429 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ftesa ose fjalëkalimi është i pavlefshëm." }, { status: 400 });

  const invite = await prisma.ownerInvite.findUnique({
    where: { tokenHash: hashOpaqueToken(parsed.data.token) },
    include: { client: true },
  });
  if (!invite || invite.acceptedAt || invite.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "Ftesa nuk është e vlefshme." }, { status: 404 });
  }

  const existing = await prisma.user.findUnique({ where: { email: invite.email } });
  if (existing && (existing.role !== "PET_OWNER" || existing.clientId !== invite.clientId || existing.clinicId !== invite.clinicId)) {
    return NextResponse.json({ error: "Ky email nuk mund të lidhet me këtë ftesë." }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash, active: true, fullName: invite.client.fullName },
      })
    : await prisma.user.create({
        data: {
          clinicId: invite.clinicId,
          clientId: invite.clientId,
          email: invite.email,
          passwordHash,
          fullName: invite.client.fullName,
          role: "PET_OWNER",
          phone: invite.client.phone,
        },
      });

  await prisma.ownerInvite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
  await writeAudit({
    clinicId: invite.clinicId,
    actorId: user.id,
    action: "CREATE",
    resource: "clients",
    resourceId: invite.clientId,
    meta: { invite: true },
  });

  return NextResponse.json({ ok: true });
}
