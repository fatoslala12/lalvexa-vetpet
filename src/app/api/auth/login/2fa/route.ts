import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { decryptSecret, verifyTotp } from "@/lib/totp";
import {
  CHALLENGE_COOKIE,
  SESSION_COOKIE,
  createSession,
  hashOpaqueToken,
  homePath,
  sessionCookieOptions,
} from "@/lib/auth";

const schema = z.object({ code: z.string().min(6).max(8) });

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }

  const jar = await cookies();
  const token = jar.get(CHALLENGE_COOKIE)?.value;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!token || !parsed.success) {
    return NextResponse.json({ error: "Kodi i verifikimit mungon." }, { status: 400 });
  }

  const challenge = await prisma.loginChallenge.findUnique({
    where: { tokenHash: hashOpaqueToken(token) },
    include: { user: { include: { clinic: { select: { active: true } } } } },
  });
  if (!challenge || challenge.expiresAt < new Date() || !challenge.user.totpSecret) {
    return NextResponse.json({ error: "Sesioni i verifikimit ka skaduar." }, { status: 401 });
  }

  const secret = decryptSecret(challenge.user.totpSecret);
  if (!verifyTotp(secret, parsed.data.code)) {
    await writeAudit({
      clinicId: challenge.user.clinicId,
      actorId: challenge.user.id,
      action: "LOGIN_2FA_FAILED",
      resource: "sessions",
    });
    return NextResponse.json({ error: "Kodi i verifikimit është i pasaktë." }, { status: 401 });
  }

  if (challenge.user.clinic && !challenge.user.clinic.active) {
    return NextResponse.json({ error: "Klinika është e çaktivizuar." }, { status: 403 });
  }

  await prisma.loginChallenge.delete({ where: { id: challenge.id } });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const session = await createSession(challenge.user.id, {
    ip,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });
  await writeAudit({
    clinicId: challenge.user.clinicId,
    actorId: challenge.user.id,
    action: "LOGIN",
    resource: "sessions",
    ip,
  });

  const response = NextResponse.json({ ok: true, redirect: homePath(challenge.user) });
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  response.cookies.set(CHALLENGE_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
  return response;
}
