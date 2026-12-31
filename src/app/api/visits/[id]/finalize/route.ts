import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canApproveClinical } from "@/lib/clinical";
import { createVisitDraft, FinanceError } from "@/lib/finance";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Vetëm veterineri mund ta finalizojë vizitën." }, { status: 403 });
  }
  const { id } = await context.params;
  const visit = await prisma.visit.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  if (visit.status === "FINALIZED") return NextResponse.json({ visit });
  if (!visit.diagnosis.trim() || !visit.treatment.trim()) {
    return NextResponse.json({ error: "Finalizimi kërkon diagnozë përfundimtare dhe plan trajtimi të shkruar nga veterineri." }, { status: 400 });
  }

  const updated = await prisma.visit.update({
    where: { id: visit.id },
    data: { status: "FINALIZED", finalizedAt: new Date() },
  });
  if (visit.appointmentId) {
    await prisma.appointment.update({
      where: { id: visit.appointmentId },
      data: { status: "COMPLETED" },
    });
  }
  await prisma.medicalRecord.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: visit.patientId,
      authorId: auth.user.id,
      kind: "VISIT",
      title: visit.complaint,
      body: `Diagnoza: ${visit.diagnosis}\nPlani: ${visit.treatment}`,
      occurredAt: visit.visitedAt,
      versions: { create: { version: 1, authorId: auth.user.id, snapshot: { diagnosis: visit.diagnosis, treatment: visit.treatment } } },
    },
  });
  let invoice = null;
  const charges = await prisma.visitCharge.count({ where: { visitId: visit.id, invoiceId: null } });
  if (charges > 0) {
    try {
      invoice = await prisma.$transaction((tx) => createVisitDraft(tx, { clinicId: auth.user.clinicId!, visitId: visit.id }));
    } catch (error) {
      if (!(error instanceof FinanceError)) throw error;
    }
  }
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "APPROVE",
    resource: "clinical_records",
    resourceId: visit.id,
    meta: { finalized: true, invoiceId: invoice?.id ?? null },
  });
  return NextResponse.json({ visit: updated, invoice });
}
