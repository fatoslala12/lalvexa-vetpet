import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { saveClinicFile } from "@/lib/files";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const form = await request.formData();
  const patientId = String(form.get("patientId") ?? "");
  const clientId = String(form.get("clientId") ?? "");
  const visitId = String(form.get("visitId") ?? "");
  const vaccinationId = String(form.get("vaccinationId") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const kind = String(form.get("kind") ?? "Dokument").trim() || "Dokument";
  const file = form.get("file");

  if (!(file instanceof File) || title.length < 2) {
    return NextResponse.json({ error: "Ngarko një dokument me titull." }, { status: 400 });
  }

  const resource = patientId ? "patients" : "clients";
  const auth = await authorize(resource, "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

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

  try {
    const saved = await saveClinicFile(auth.user.clinicId, patientId ? `patients/${patientId}` : `clients/${clientId}`, file, "document");
    const document = await prisma.clinicalDocument.create({
      data: {
        clinicId: auth.user.clinicId,
        patientId: patientId || null,
        clientId: clientId || null,
        visitId: visitId || null,
        vaccinationId: vaccinationId || null,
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
