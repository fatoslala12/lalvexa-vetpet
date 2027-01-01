import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

export async function GET() {
  const auth = await authorize("sessions", "VIEW", { clinicRequired: false });
  if ("response" in auth) return auth.response;

  const sessions = await prisma.session.findMany({
    where: { userId: auth.user.id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      lastSeenAt: true,
      expiresAt: true,
      ip: true,
      userAgent: true,
    },
  });

  return NextResponse.json({
    sessions: sessions
      .map((session) => ({
        ...session,
        current: session.id === auth.user.sessionId,
      }))
      .sort((left, right) => Number(right.current) - Number(left.current)),
  });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("sessions", "MANAGE", { clinicRequired: false });
  if ("response" in auth) return auth.response;

  await prisma.session.updateMany({
    where: {
      userId: auth.user.id,
      revokedAt: null,
      id: { not: auth.user.sessionId },
    },
    data: { revokedAt: new Date() },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "SESSIONS_REVOKED",
    resource: "sessions",
  });
  return NextResponse.json({ ok: true });
}
