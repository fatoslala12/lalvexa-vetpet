import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { saveClinicFile } from "@/lib/files";
import { userCan } from "@/lib/auth";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const form = await request.formData();
  const patientId = String(form.get("patientId") ?? "");
  const clientId = String(form.get("clientId") ?? "");
  const visitId = String(form.get("visitId") ?? "");
  const vaccinationId = String(form.get("vaccinationId") ?? "");
  const surgeryId = String(form.get("surgeryId") ?? "");
  const hospitalizationId = String(form.get("hospitalizationId") ?? "");
  const labOrderId = String(form.get("labOrderId") ?? "");
  const imagingStudyId = String(form.get("imagingStudyId") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const kind = String(form.get("kind") ?? "Dokument").trim() || "Dokument";
  const file = form.get("file");

  if (!(file instanceof File) || title.length < 2) {
    return NextResponse.json({ error: "Ngarko një dokument me titull." }, { status: 400 });
  }

  const resource = labOrderId ? "lab" : patientId ? "patients" : "clients";
  const auth = await authorize(resource, labOrderId ? "VIEW" : "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  if (labOrderId && !userCan(auth.user, "lab", "UPDATE") && !userCan(auth.user, "lab", "CREATE")) {
    return NextResponse.json({ error: "Nuk ke leje për dokumentin e laboratorit." }, { status: 403 });
  }
  if ((surgeryId || hospitalizationId || imagingStudyId) && !userCan(auth.user, "clinical_records", "CREATE") && !userCan(auth.user, "clinical_records", "UPDATE")) {
    return NextResponse.json({ error: "Nuk ke leje për dokumentin klinik." }, { status: 403 });
  }

  if (patientId) {
    const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId: auth.user.clinicId } });
    if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });
  } else if (clientId) {
    const client = await prisma.client.findFirst({ where: { id: clientId, clinicId: auth.user.clinicId } });
    if (!client) return NextResponse.json({ error: "Pronari nuk u gjet." }, { status: 404 });
  } else {
    return NextResponse.json({ error: "Dokumenti duhet të lidhet me një pronar ose kafshë." }, { status: 400 });
  }

  if (visitId) {
    const visit = await prisma.visit.findFirst({
      where: { id: visitId, clinicId: auth.user.clinicId, ...(patientId ? { patientId } : {}) },
    });
    if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  }
  if (vaccinationId) {
    const vaccination = await prisma.vaccination.findFirst({
      where: { id: vaccinationId, clinicId: auth.user.clinicId, ...(patientId ? { patientId } : {}) },
    });
    if (!vaccination) return NextResponse.json({ error: "Vaksinimi nuk u gjet." }, { status: 404 });
  }
  if (surgeryId) {
    const surgery = await prisma.surgery.findFirst({ where: { id: surgeryId, clinicId: auth.user.clinicId, ...(patientId ? { patientId } : {}) } });
    if (!surgery) return NextResponse.json({ error: "Ndërhyrja nuk u gjet." }, { status: 404 });
  }
  if (hospitalizationId) {
    const stay = await prisma.hospitalization.findFirst({ where: { id: hospitalizationId, clinicId: auth.user.clinicId, ...(patientId ? { patientId } : {}) } });
    if (!stay) return NextResponse.json({ error: "Hospitalizimi nuk u gjet." }, { status: 404 });
  }
  if (labOrderId) {
    const order = await prisma.labOrder.findFirst({ where: { id: labOrderId, clinicId: auth.user.clinicId, ...(patientId ? { patientId } : {}) } });
    if (!order) return NextResponse.json({ error: "Kërkesa e laboratorit nuk u gjet." }, { status: 404 });
  }
  if (imagingStudyId) {
    const study = await prisma.imagingStudy.findFirst({ where: { id: imagingStudyId, clinicId: auth.user.clinicId, ...(patientId ? { patientId } : {}) } });
    if (!study) return NextResponse.json({ error: "Ekzaminimi nuk u gjet." }, { status: 404 });
  }

  try {
    const saved = await saveClinicFile(auth.user.clinicId, patientId ? `patients/${patientId}` : `clients/${clientId}`, file, "document");
    const document = await prisma.clinicalDocument.create({
      data: {
        clinicId: auth.user.clinicId,
        patientId: patientId || null,
        clientId: clientId || null,
        visitId: visitId || null,
        vaccinationId: vaccinationId || null,
        surgeryId: surgeryId || null,
        hospitalizationId: hospitalizationId || null,
        labOrderId: labOrderId || null,
        imagingStudyId: imagingStudyId || null,
        uploadedBy: auth.user.id,
        kind,
        title,
        fileName: saved.fileName,
        mimeType: saved.mimeType,
        filePath: saved.relative,
      },
    });
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "CREATE",
      resource,
      resourceId: document.id,
      meta: { document: true },
    });
    return NextResponse.json({ document });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Dokumenti nuk u ruajt." }, { status: 400 });
  }
}
