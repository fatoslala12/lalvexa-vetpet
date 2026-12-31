import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { userCan } from "@/lib/auth";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  if (!userCan(auth.user, "clinical_records", "VIEW")) {
    return NextResponse.json({ error: "Nuk ke leje për vizitën mjekësore." }, { status: 403 });
  }

  const { id } = await context.params;
  const appointment = await prisma.appointment.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { visit: true, patient: true },
  });
  if (!appointment) return NextResponse.json({ error: "Takimi nuk u gjet." }, { status: 404 });

  const visit = appointment.visit ?? await prisma.visit.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: appointment.patientId,
      appointmentId: appointment.id,
      vetId: appointment.vetId,
      visitedAt: new Date(),
      complaint: appointment.reason,
      diagnosis: "Në vlerësim",
      treatment: "Vizita u hap nga kalendari.",
      weightKg: appointment.patient.weightKg,
    },
  });

  if (appointment.status !== "COMPLETED") {
    await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        status: "IN_PROGRESS",
        arrivedAt: appointment.arrivedAt ?? new Date(),
      },
    });
  }

  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clinical_records",
    resourceId: visit.id,
    meta: { appointmentId: appointment.id },
  });

  return NextResponse.json({ visit, patientId: appointment.patientId });
}
