import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";

const createSchema = z.object({
  patientId: z.string().min(1),
  vetId: z.string().min(1),
  startsAt: z.string().min(1),
  reason: z.string().min(3).max(180),
  room: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e takimit janë të paplota." }, { status: 400 });
  }

  const startsAt = new Date(parsed.data.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return NextResponse.json({ error: "Data e takimit është e pavlefshme." }, { status: 400 });
  }

  const [patient, vet] = await Promise.all([
    prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: user.clinicId } }),
    prisma.user.findFirst({ where: { id: parsed.data.vetId, clinicId: user.clinicId, active: true } }),
  ]);
  if (!patient || !vet) {
    return NextResponse.json({ error: "Pacienti ose veterineri nuk u gjet." }, { status: 404 });
  }

  const appointment = await prisma.appointment.create({
    data: {
      clinicId: user.clinicId,
      patientId: patient.id,
      vetId: vet.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
      reason: parsed.data.reason,
      room: parsed.data.room,
      status: "SCHEDULED",
    },
  });

  await prisma.notification.create({
    data: {
      clinicId: user.clinicId,
      title: "Takim i ri",
      body: `${patient.name} u caktua më ${startsAt.toISOString()}.`,
      href: "/takimet",
    },
  });

  return NextResponse.json({ appointment });
}
