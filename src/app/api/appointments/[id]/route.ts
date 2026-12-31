import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { authorize } from "@/lib/access";
import { userCan } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { assertBookable } from "@/lib/schedule";

const schema = z.object({
  status: z.enum(["SCHEDULED", "CONFIRMED", "CHECKED_IN", "WAITING", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  startsAt: z.string().optional(),
  vetId: z.string().optional(),
  roomId: z.string().nullable().optional(),
  branchId: z.string().nullable().optional(),
  priority: z.number().int().min(0).max(9).optional(),
  notes: z.string().max(240).optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  const user = auth.user;
  if (!user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Ndryshimi i takimit është i pavlefshëm." }, { status: 400 });
  }

  if (parsed.data.status === "COMPLETED" && !userCan(user, "appointments", "APPROVE") && user.role !== "VET") {
    await writeAudit({
      clinicId: user.clinicId,
      actorId: user.id,
      action: "DENY",
      resource: "appointments",
      resourceId: id,
      meta: { permission: "APPROVE" },
    });
    return NextResponse.json({ error: "Nuk ke leje për ta mbyllur takimin." }, { status: 403 });
  }

  const existing = await prisma.appointment.findFirst({
    where: { id, clinicId: user.clinicId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Takimi nuk u gjet." }, { status: 404 });
  }

  const vetId = parsed.data.vetId ?? existing.vetId;
  if (parsed.data.vetId) {
    const vet = await prisma.user.findFirst({
      where: { id: parsed.data.vetId, clinicId: user.clinicId, active: true },
    });
    if (!vet) return NextResponse.json({ error: "Veterineri nuk u gjet." }, { status: 404 });
  }

  let roomId = parsed.data.roomId === undefined ? existing.roomId : parsed.data.roomId;
  let roomName = existing.room;
  let branchId = parsed.data.branchId === undefined ? existing.branchId : parsed.data.branchId;
  if (parsed.data.branchId) {
    const branch = await prisma.branch.findFirst({ where: { id: parsed.data.branchId, clinicId: user.clinicId } });
    if (!branch) return NextResponse.json({ error: "Dega nuk u gjet." }, { status: 404 });
  }
  if (parsed.data.roomId) {
    const room = await prisma.room.findFirst({ where: { id: parsed.data.roomId, clinicId: user.clinicId } });
    if (!room) return NextResponse.json({ error: "Kabineti nuk u gjet." }, { status: 404 });
    roomId = room.id;
    roomName = room.name;
    branchId = room.branchId ?? branchId;
  } else if (parsed.data.branchId && roomId) {
    const currentRoom = await prisma.room.findFirst({ where: { id: roomId, clinicId: user.clinicId } });
    if (currentRoom?.branchId && currentRoom.branchId !== parsed.data.branchId) {
      roomId = null;
      roomName = null;
    }
  }

  const startsAt = parsed.data.startsAt ? new Date(parsed.data.startsAt) : existing.startsAt;
  if (Number.isNaN(startsAt.getTime())) {
    return NextResponse.json({ error: "Data e takimit është e pavlefshme." }, { status: 400 });
  }
  const duration = existing.endsAt.getTime() - existing.startsAt.getTime();
  const endsAt = new Date(startsAt.getTime() + duration);
  const nextStatus = parsed.data.status ?? existing.status;
  const moving = Boolean(parsed.data.startsAt || parsed.data.vetId || parsed.data.roomId !== undefined);

  if (moving && !["CANCELLED", "NO_SHOW", "COMPLETED"].includes(nextStatus)) {
    const problem = await assertBookable({
      clinicId: user.clinicId,
      vetId,
      roomId,
      startsAt,
      endsAt,
      ignoreId: existing.id,
    });
    if (problem) return NextResponse.json({ error: problem }, { status: 409 });
  }

  const appointment = await prisma.appointment.update({
    where: { id: existing.id },
    data: {
      status: nextStatus,
      startsAt,
      endsAt,
      vetId,
      roomId,
      room: roomName,
      branchId,
      priority: parsed.data.priority ?? existing.priority,
      notes: parsed.data.notes ?? existing.notes,
      confirmedAt: nextStatus === "CONFIRMED" ? existing.confirmedAt ?? new Date() : existing.confirmedAt,
      arrivedAt: nextStatus === "CHECKED_IN" || nextStatus === "WAITING" ? existing.arrivedAt ?? new Date() : existing.arrivedAt,
      reminderSentAt: moving ? null : existing.reminderSentAt,
    },
  });
  await writeAudit({
    clinicId: user.clinicId,
    actorId: user.id,
    action: parsed.data.status === "COMPLETED" ? "APPROVE" : "UPDATE",
    resource: "appointments",
    resourceId: appointment.id,
    meta: { status: appointment.status, startsAt: appointment.startsAt.toISOString() },
  });

  return NextResponse.json({ appointment });
}
