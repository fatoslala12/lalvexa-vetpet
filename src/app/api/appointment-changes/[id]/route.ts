import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { assertBookable } from "@/lib/schedule";
import { notifyOwner } from "@/lib/notify";

const schema = z.object({ action: z.enum(["accept", "decline"]) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Veprimi mungon." }, { status: 400 });
  const { id } = await context.params;
  const change = await prisma.appointmentChange.findFirst({
    where: { id, clinicId: auth.user.clinicId, status: "PENDING" },
    include: { appointment: { include: { patient: { include: { client: true } } } } },
  });
  if (!change) return NextResponse.json({ error: "Kërkesa nuk u gjet." }, { status: 404 });

  if (parsed.data.action === "decline") {
    await prisma.appointmentChange.update({ where: { id: change.id }, data: { status: "DECLINED" } });
    return NextResponse.json({ ok: true });
  }

  const duration = change.appointment.endsAt.getTime() - change.appointment.startsAt.getTime();
  const endsAt = new Date(change.requestedAt.getTime() + duration);
  const blocked = await assertBookable({
    clinicId: auth.user.clinicId,
    vetId: change.appointment.vetId,
    roomId: change.appointment.roomId,
    startsAt: change.requestedAt,
    endsAt,
    ignoreId: change.appointmentId,
  });
  if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });

  await prisma.appointment.update({
    where: { id: change.appointmentId },
    data: { startsAt: change.requestedAt, endsAt, status: "CONFIRMED", confirmedAt: new Date() },
  });
  await prisma.appointmentChange.update({ where: { id: change.id }, data: { status: "ACCEPTED" } });

  const owner = await prisma.user.findFirst({
    where: { clinicId: auth.user.clinicId, clientId: change.clientId, role: "PET_OWNER" },
  });
  await notifyOwner({
    clinicId: auth.user.clinicId,
    userId: owner?.id,
    email: change.appointment.patient.client.email,
    phone: change.appointment.patient.client.phone,
    title: "Takimi u ndryshua",
    body: `${change.appointment.patient.name} · orari i ri u pranua.`,
    href: "/portali/takimet",
  });
  return NextResponse.json({ ok: true });
}
