import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { hitRateLimit } from "@/lib/redis";
import { writeAudit } from "@/lib/audit";
import {
  CHALLENGE_COOKIE,
  SESSION_COOKIE,
  createSession,
  hashOpaqueToken,
  homePath,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await hitRateLimit(`login:${ip}`, 12, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Shumë tentativa. Provo sërish pas disa minutash." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Email ose fjalëkalimi është i pasaktë." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    include: { clinic: { select: { active: true } } },
  });

  if (!user || !user.active || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    await writeAudit({
      clinicId: user?.clinicId,
      actorId: user?.id,
      action: "LOGIN_FAILED",
      resource: "sessions",
      ip,
    });
    return NextResponse.json({ error: "Email ose fjalëkalimi është i pasaktë." }, { status: 401 });
  }

  if (user.clinic && !user.clinic.active) {
    return NextResponse.json({ error: "Klinika është e çaktivizuar." }, { status: 403 });
  }

  if (user.totpEnabled && user.totpSecret) {
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await prisma.loginChallenge.create({
      data: { userId: user.id, tokenHash: hashOpaqueToken(token), expiresAt },
    });
    const response = NextResponse.json({ twoFactor: true });
    response.cookies.set(CHALLENGE_COOKIE, token, sessionCookieOptions(expiresAt));
    return response;
  }

  const session = await createSession(user.id, {
    ip,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });
  await writeAudit({
    clinicId: user.clinicId,
    actorId: user.id,
    action: "LOGIN",
    resource: "sessions",
    ip,
  });

  const response = NextResponse.json({ ok: true, redirect: homePath(user) });
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
