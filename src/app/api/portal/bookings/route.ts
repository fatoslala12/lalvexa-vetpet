import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/csrf";
import { requireOwnerApi, ownedPatient } from "@/lib/portal";
import { prisma } from "@/lib/prisma";
import { submitBooking } from "@/lib/booking";

const schema = z.object({
  patientId: z.string().min(1),
  branchId: z.string().optional(),
  serviceId: z.string().optional(),
  preferredAt: z.string().min(1),
  reason: z.string().min(3).max(180),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat e rezervimit janë të paplota." }, { status: 400 });

  const patient = await ownedPatient(auth.user, parsed.data.patientId);
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  const preferredAt = new Date(parsed.data.preferredAt);
  if (Number.isNaN(preferredAt.getTime()) || preferredAt.getTime() < Date.now() - 60_000) {
    return NextResponse.json({ error: "Zgjidh një orar të ardhshëm." }, { status: 400 });
  }

  const clinic = await prisma.clinic.findUnique({ where: { id: auth.user.clinicId } });
  const client = await prisma.client.findFirst({ where: { id: auth.user.clientId, clinicId: auth.user.clinicId } });
  if (!clinic?.bookingEnabled || !client) {
    return NextResponse.json({ error: "Rezervimi online nuk është i hapur." }, { status: 403 });
  }
  if (parsed.data.branchId) {
    const branch = await prisma.branch.findFirst({ where: { id: parsed.data.branchId, clinicId: auth.user.clinicId, active: true } });
    if (!branch) return NextResponse.json({ error: "Dega nuk u gjet." }, { status: 404 });
  }
  if (parsed.data.serviceId) {
    const service = await prisma.clinicService.findFirst({ where: { id: parsed.data.serviceId, clinicId: auth.user.clinicId, active: true } });
    if (!service) return NextResponse.json({ error: "Shërbimi nuk u gjet." }, { status: 404 });
  }

  const result = await submitBooking({
    clinicId: auth.user.clinicId,
    autoConfirm: clinic.bookingAutoConfirm,
    clientId: auth.user.clientId,
    patientId: patient.id,
    branchId: parsed.data.branchId,
    serviceId: parsed.data.serviceId,
    ownerName: client.fullName,
    phone: client.phone,
    email: client.email,
    petName: patient.name,
    preferredAt,
    reason: parsed.data.reason,
  });

  return NextResponse.json({
    ok: true,
    confirmed: result.confirmed,
    message: result.confirmed ? "Takimi u konfirmua." : "Kërkesa u dërgua për konfirmim.",
  });
}
