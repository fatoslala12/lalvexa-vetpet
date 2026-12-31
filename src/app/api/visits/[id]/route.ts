import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({
  vetId: z.string().optional(),
  visitType: z.string().max(80).optional(),
  complaint: z.string().max(240).optional(),
  anamnesis: z.string().max(4000).optional(),
  preliminaryDiagnosis: z.string().max(500).optional(),
  diagnosis: z.string().max(500).optional(),
  treatment: z.string().max(2000).optional(),
  recommendations: z.string().max(2000).optional(),
  medicationsNote: z.string().max(2000).optional(),
  physicalExam: z.string().max(4000).optional(),
  clinicalFindings: z.string().max(4000).optional(),
  soapSubjective: z.string().max(4000).optional(),
  soapObjective: z.string().max(4000).optional(),
  soapAssessment: z.string().max(4000).optional(),
  soapPlan: z.string().max(4000).optional(),
  weightKg: z.number().positive().max(2000).nullable().optional(),
  temperatureC: z.number().min(30).max(45).nullable().optional(),
  heartRate: z.number().int().min(10).max(400).nullable().optional(),
  respiratoryRate: z.number().int().min(4).max(200).nullable().optional(),
  nextCheckAt: z.string().nullable().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për ta ndryshuar vizitën." }, { status: 403 });
  }
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ndryshimi i vizitës është i pavlefshëm." }, { status: 400 });

  const visit = await prisma.visit.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  if (visit.status === "FINALIZED") {
    return NextResponse.json({ error: "Vizita e finalizuar korrigjohet vetëm me shtesë të dokumentuar." }, { status: 409 });
  }

  if (parsed.data.vetId) {
    const vet = await prisma.user.findFirst({
      where: { id: parsed.data.vetId, clinicId: auth.user.clinicId, active: true, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } },
    });
    if (!vet) return NextResponse.json({ error: "Veterineri nuk u gjet." }, { status: 404 });
  }

  const updated = await prisma.visit.update({
    where: { id: visit.id },
    data: {
      vetId: parsed.data.vetId ?? visit.vetId,
      visitType: parsed.data.visitType ?? visit.visitType,
      complaint: parsed.data.complaint ?? visit.complaint,
      anamnesis: parsed.data.anamnesis ?? visit.anamnesis,
      preliminaryDiagnosis: parsed.data.preliminaryDiagnosis ?? visit.preliminaryDiagnosis,
      diagnosis: parsed.data.diagnosis ?? visit.diagnosis,
      treatment: parsed.data.treatment ?? visit.treatment,
      recommendations: parsed.data.recommendations ?? visit.recommendations,
      medicationsNote: parsed.data.medicationsNote ?? visit.medicationsNote,
      physicalExam: parsed.data.physicalExam ?? visit.physicalExam,
      clinicalFindings: parsed.data.clinicalFindings ?? visit.clinicalFindings,
      soapSubjective: parsed.data.soapSubjective ?? visit.soapSubjective,
      soapObjective: parsed.data.soapObjective ?? visit.soapObjective,
      soapAssessment: parsed.data.soapAssessment ?? visit.soapAssessment,
      soapPlan: parsed.data.soapPlan ?? visit.soapPlan,
      weightKg: parsed.data.weightKg === undefined ? visit.weightKg : parsed.data.weightKg,
      temperatureC: parsed.data.temperatureC === undefined ? visit.temperatureC : parsed.data.temperatureC,
      heartRate: parsed.data.heartRate === undefined ? visit.heartRate : parsed.data.heartRate,
      respiratoryRate: parsed.data.respiratoryRate === undefined ? visit.respiratoryRate : parsed.data.respiratoryRate,
      nextCheckAt: parsed.data.nextCheckAt === undefined ? visit.nextCheckAt : parsed.data.nextCheckAt ? new Date(parsed.data.nextCheckAt) : null,
    },
  });

  const previousWeight = visit.weightKg == null ? null : Number(visit.weightKg);
  if (parsed.data.weightKg && parsed.data.weightKg !== previousWeight) {
    await prisma.weightEntry.create({
      data: {
        clinicId: auth.user.clinicId,
        patientId: visit.patientId,
        authorId: auth.user.id,
        weightKg: parsed.data.weightKg,
        measuredAt: new Date(),
        note: "Nga vizita mjekësore",
      },
    });
    await prisma.patient.update({ where: { id: visit.patientId }, data: { weightKg: parsed.data.weightKg } });
  }

  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "clinical_records",
    resourceId: visit.id,
    meta: { draft: true },
  });
  return NextResponse.json({ visit: updated, savedAt: new Date().toISOString() });
}
