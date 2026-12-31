import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/csrf";
import { requireOwnerApi, ownedPatient } from "@/lib/portal";
import { prisma } from "@/lib/prisma";
import { saveClinicFile } from "@/lib/files";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;
  const form = await request.formData();
  const patientId = String(form.get("patientId") ?? "");
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Ngarko një fotografi." }, { status: 400 });
  const patient = await ownedPatient(auth.user, patientId);
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  try {
    const saved = await saveClinicFile(auth.user.clinicId, `patients/${patient.id}`, file, "photo");
    await prisma.patient.update({ where: { id: patient.id }, data: { photoPath: saved.relative } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Fotografia nuk u ruajt." }, { status: 400 });
  }
}
