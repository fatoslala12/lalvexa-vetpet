import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canApproveClinical } from "@/lib/clinical";

const schema = z.object({
  patientId: z.string().min(1),
  visitId: z.string().optional(),
  vaccineType: z.string().min(2).max(80),
  manufacturer: z.string().min(2).max(80),
  lotNumber: z.string().min(1).max(40),
  administeredAt: z.string().min(1),
  nextDoseAt: z.string().optional(),
  expiresAt: z.string().optional(),
  notes: z.string().max(240).optional(),
  planItemId: z.string().optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Vaksinimin e regjistron veterineri." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat e vaksinës janë të paplota." }, { status: 400 });

  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });
  if (parsed.data.visitId) {
    const visit = await prisma.visit.findFirst({
      where: { id: parsed.data.visitId, clinicId: auth.user.clinicId, patientId: patient.id },
    });
    if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  }

  const vaccination = await prisma.vaccination.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      visitId: parsed.data.visitId,
      vetId: auth.user.id,
      vaccineType: parsed.data.vaccineType,
      manufacturer: parsed.data.manufacturer,
      lotNumber: parsed.data.lotNumber,
      administeredAt: new Date(parsed.data.administeredAt),
      nextDoseAt: parsed.data.nextDoseAt ? new Date(parsed.data.nextDoseAt) : null,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      notes: parsed.data.notes,
    },
  });
  if (parsed.data.planItemId) {
    await prisma.vaccinePlanItem.updateMany({
      where: { id: parsed.data.planItemId, clinicId: auth.user.clinicId, patientId: patient.id },
      data: { status: "DONE" },
    });
  }
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clinical_records",
    resourceId: vaccination.id,
    meta: { vaccine: true },
  });
  return NextResponse.json({ vaccination });
}
