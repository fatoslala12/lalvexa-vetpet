import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { addDays, startOfTiraneDay } from "@/lib/format";
import { ensureWaitingRoomToken } from "@/lib/schedule";

const LIVE = ["CHECKED_IN", "WAITING", "IN_PROGRESS"] as const;

export async function GET() {
  const auth = await authorize("appointments", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 });
  }

  const start = startOfTiraneDay();
  const end = addDays(start, 1);
  const token = await ensureWaitingRoomToken(auth.user.clinicId);
  const appointments = await prisma.appointment.findMany({
    where: {
      clinicId: auth.user.clinicId,
      startsAt: { gte: start, lt: end },
      status: { in: [...LIVE, "CONFIRMED"] },
    },
    include: {
      patient: { include: { client: true } },
      vet: true,
      roomRef: true,
    },
    orderBy: [{ priority: "desc" }, { arrivedAt: "asc" }, { startsAt: "asc" }],
  });

  return NextResponse.json({
    token,
    appointments: appointments.map((appointment) => ({
      id: appointment.id,
      status: appointment.status,
      priority: appointment.priority,
      startsAt: appointment.startsAt.toISOString(),
      arrivedAt: appointment.arrivedAt?.toISOString() ?? null,
      vetId: appointment.vetId,
      vetName: appointment.vet.fullName,
      roomName: appointment.roomRef?.name ?? appointment.room,
      patientId: appointment.patientId,
      patientName: appointment.patient.name,
      species: appointment.patient.species,
      portraitHue: appointment.patient.portraitHue,
      photo: Boolean(appointment.patient.photoPath),
      ownerName: appointment.patient.client.fullName,
    })),
  });
}
