import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("sessions", "MANAGE", { clinicRequired: false });
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const session = await prisma.session.findFirst({
    where: { id, userId: auth.user.id, revokedAt: null },
  });
  if (!session) return NextResponse.json({ error: "Sesioni nuk u gjet." }, { status: 404 });

  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "SESSION_REVOKED",
    resource: "sessions",
    resourceId: session.id,
  });
  return NextResponse.json({ ok: true, current: session.id === auth.user.sessionId });
}
