import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canApproveClinical } from "@/lib/clinical";

const itemSchema = z.object({
  medication: z.string().min(2).max(80),
  dose: z.string().min(1).max(80),
  form: z.string().min(1).max(40),
  frequency: z.string().min(1).max(80),
  duration: z.string().min(1).max(80),
  instructions: z.string().min(1).max(240),
});

const schema = z.object({
  patientId: z.string().min(1),
  visitId: z.string().optional(),
  notes: z.string().max(240).optional(),
  items: z.array(itemSchema).min(1).max(12),
  issue: z.boolean().optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Recetën e shkruan dhe e miraton veterineri." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Receta kërkon medikament, dozë dhe udhëzime të vendosura nga veterineri." }, { status: 400 });

  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });
  if (parsed.data.visitId) {
    const visit = await prisma.visit.findFirst({
      where: { id: parsed.data.visitId, clinicId: auth.user.clinicId, patientId: patient.id },
    });
    if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  }

  const prescription = await prisma.prescription.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      visitId: parsed.data.visitId,
      vetId: auth.user.id,
      notes: parsed.data.notes,
      status: parsed.data.issue ? "ISSUED" : "DRAFT",
      issuedAt: parsed.data.issue ? new Date() : null,
      items: { create: parsed.data.items },
    },
    include: { items: true },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: parsed.data.issue ? "APPROVE" : "CREATE",
    resource: "clinical_records",
    resourceId: prescription.id,
    meta: { prescription: true },
  });
  return NextResponse.json({ prescription });
}
