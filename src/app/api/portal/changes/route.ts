import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/csrf";
import { requireOwnerApi } from "@/lib/portal";
import { prisma } from "@/lib/prisma";
import { notifyClinicStaff } from "@/lib/notify";

const schema = z.object({
  appointmentId: z.string().min(1),
  requestedAt: z.string().min(1),
  reason: z.string().min(3).max(180),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kërkesa e ndryshimit është e paplotë." }, { status: 400 });

  const appointment = await prisma.appointment.findFirst({
    where: {
      id: parsed.data.appointmentId,
      clinicId: auth.user.clinicId,
      patient: { clientId: auth.user.clientId },
      status: { in: ["SCHEDULED", "CONFIRMED"] },
    },
    include: { patient: true },
  });
  if (!appointment) return NextResponse.json({ error: "Takimi nuk u gjet." }, { status: 404 });

  const requestedAt = new Date(parsed.data.requestedAt);
  if (Number.isNaN(requestedAt.getTime()) || requestedAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "Zgjidh një orar të ardhshëm." }, { status: 400 });
  }

  const change = await prisma.appointmentChange.create({
    data: {
      clinicId: auth.user.clinicId,
      clientId: auth.user.clientId,
      appointmentId: appointment.id,
      requestedAt,
      reason: parsed.data.reason,
    },
  });
  await notifyClinicStaff(auth.user.clinicId, "Kërkesë ndryshimi takimi", `${appointment.patient.name} · ${parsed.data.reason}`, "/takimet");
  return NextResponse.json({ change });
}
