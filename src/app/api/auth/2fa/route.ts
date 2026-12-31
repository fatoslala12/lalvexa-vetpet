import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { getSessionUser, verifyPassword } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { decryptSecret, encryptSecret, generateTotpSecret, totpUri, verifyTotp } from "@/lib/totp";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });

  const secret = generateTotpSecret();
  await prisma.user.update({
    where: { id: user.id },
    data: { totpSecret: encryptSecret(secret), totpEnabled: false },
  });
  await writeAudit({
    clinicId: user.clinicId,
    actorId: user.id,
    action: "2FA_SETUP",
    resource: "sessions",
  });
  return NextResponse.json({ secret, uri: totpUri(secret, user.email) });
}

const enableSchema = z.object({ code: z.string().min(6).max(8) });

export async function PUT(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  const parsed = enableSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kodi mungon." }, { status: 400 });

  const record = await prisma.user.findUnique({ where: { id: user.id } });
  if (!record?.totpSecret || !verifyTotp(decryptSecret(record.totpSecret), parsed.data.code)) {
    return NextResponse.json({ error: "Kodi i verifikimit është i pasaktë." }, { status: 400 });
  }
  await prisma.user.update({ where: { id: user.id }, data: { totpEnabled: true } });
  await writeAudit({ clinicId: user.clinicId, actorId: user.id, action: "2FA_ENABLED", resource: "sessions" });
  return NextResponse.json({ ok: true });
}

const disableSchema = z.object({
  code: z.string().min(6).max(8),
  password: z.string().min(8).max(128),
});

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  const parsed = disableSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat janë të paplota." }, { status: 400 });

  const record = await prisma.user.findUnique({ where: { id: user.id } });
  if (
    !record?.totpSecret ||
    !(await verifyPassword(parsed.data.password, record.passwordHash)) ||
    !verifyTotp(decryptSecret(record.totpSecret), parsed.data.code)
  ) {
    return NextResponse.json({ error: "Fjalëkalimi ose kodi është i pasaktë." }, { status: 401 });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { totpEnabled: false, totpSecret: null },
  });
  await writeAudit({ clinicId: user.clinicId, actorId: user.id, action: "2FA_DISABLED", resource: "sessions" });
  return NextResponse.json({ ok: true });
}
