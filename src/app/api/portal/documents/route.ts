import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/csrf";
import { requireOwnerApi, ownedPatient } from "@/lib/portal";
import { prisma } from "@/lib/prisma";
import { saveClinicFile } from "@/lib/files";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;

  const form = await request.formData();
  const patientId = String(form.get("patientId") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const file = form.get("file");
  if (!(file instanceof File) || title.length < 2) {
    return NextResponse.json({ error: "Ngarko një dokument me titull." }, { status: 400 });
  }
  const patient = await ownedPatient(auth.user, patientId);
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  try {
    const saved = await saveClinicFile(auth.user.clinicId, `patients/${patient.id}`, file, "document");
    const document = await prisma.clinicalDocument.create({
      data: {
        clinicId: auth.user.clinicId,
        clientId: auth.user.clientId,
        patientId: patient.id,
        uploadedBy: auth.user.id,
        kind: "Nga pronari",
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
      resource: "patients",
      resourceId: document.id,
      meta: { portal: true },
    });
    return NextResponse.json({ document: { id: document.id, title: document.title } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Dokumenti nuk u ruajt." }, { status: 400 });
  }
}
