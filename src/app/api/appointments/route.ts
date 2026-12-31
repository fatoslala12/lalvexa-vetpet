import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { authorize } from "@/lib/access";
import { writeAudit } from "@/lib/audit";
import { assertBookable } from "@/lib/schedule";

const createSchema = z.object({
  patientId: z.string().min(1),
  vetId: z.string().min(1),
  startsAt: z.string().min(1),
  reason: z.string().min(3).max(180),
  room: z.string().max(40).optional(),
  roomId: z.string().optional(),
  branchId: z.string().optional(),
  serviceId: z.string().optional(),
  durationMin: z.number().int().min(10).max(240).optional(),
  recurrenceWeeks: z.number().int().min(1).max(12).optional(),
  notes: z.string().max(240).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("appointments", "CREATE");
  if ("response" in auth) return auth.response;
  const user = auth.user;
  if (!user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e takimit janë të paplota." }, { status: 400 });
  }

  const startsAt = new Date(parsed.data.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return NextResponse.json({ error: "Data e takimit është e pavlefshme." }, { status: 400 });
  }

  const [patient, vet, service, room] = await Promise.all([
    prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: user.clinicId } }),
    prisma.user.findFirst({
      where: {
        id: parsed.data.vetId,
        clinicId: user.clinicId,
        active: true,
        role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] },
      },
    }),
    parsed.data.serviceId
      ? prisma.clinicService.findFirst({ where: { id: parsed.data.serviceId, clinicId: user.clinicId, active: true } })
      : Promise.resolve(null),
    parsed.data.roomId
      ? prisma.room.findFirst({ where: { id: parsed.data.roomId, clinicId: user.clinicId, active: true } })
      : Promise.resolve(null),
  ]);
  if (!patient || !vet) {
    return NextResponse.json({ error: "Pacienti ose veterineri nuk u gjet." }, { status: 404 });
  }
  if (parsed.data.serviceId && !service) {
    return NextResponse.json({ error: "Shërbimi nuk u gjet." }, { status: 404 });
  }
  if (parsed.data.roomId && !room) {
    return NextResponse.json({ error: "Kabineti nuk u gjet." }, { status: 404 });
  }
  if (parsed.data.branchId) {
    const branch = await prisma.branch.findFirst({ where: { id: parsed.data.branchId, clinicId: user.clinicId, active: true } });
    if (!branch) return NextResponse.json({ error: "Dega nuk u gjet." }, { status: 404 });
  }

  const durationMin = parsed.data.durationMin ?? service?.durationMin ?? 30;
  const weeks = parsed.data.recurrenceWeeks ?? 1;
  const seriesId = weeks > 1 ? randomBytes(8).toString("hex") : null;
  const created = [];
  const skipped: string[] = [];

  for (let index = 0; index < weeks; index += 1) {
    const start = new Date(startsAt.getTime() + index * 7 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + durationMin * 60 * 1000);
    const problem = await assertBookable({
      clinicId: user.clinicId,
      vetId: vet.id,
      roomId: room?.id,
      startsAt: start,
      endsAt: end,
    });
    if (problem) {
      if (weeks === 1) return NextResponse.json({ error: problem }, { status: 409 });
      skipped.push(problem);
      continue;
    }
    const appointment = await prisma.appointment.create({
      data: {
        clinicId: user.clinicId,
        patientId: patient.id,
        vetId: vet.id,
        serviceId: service?.id,
        branchId: parsed.data.branchId || room?.branchId,
        roomId: room?.id,
        startsAt: start,
        endsAt: end,
        reason: parsed.data.reason,
        room: room?.name ?? parsed.data.room,
        notes: parsed.data.notes,
        seriesId,
        status: "SCHEDULED",
      },
    });
    created.push(appointment);
  }

  if (created.length === 0) {
    return NextResponse.json({ error: skipped[0] ?? "Takimi nuk u krijua." }, { status: 409 });
  }

  await prisma.notification.create({
    data: {
      clinicId: user.clinicId,
      title: "Takim i ri",
      body: `${patient.name} u caktua për një takim të ri.`,
      href: "/takimet",
    },
  });
  await writeAudit({
    clinicId: user.clinicId,
    actorId: user.id,
    action: "CREATE",
    resource: "appointments",
    resourceId: created[0].id,
    meta: { created: created.length, skipped: skipped.length },
  });

  return NextResponse.json({ appointment: created[0], created: created.length, skipped: skipped.length });
}
