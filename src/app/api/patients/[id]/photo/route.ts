import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { getSessionUser, patientScope, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { readStoredFile, saveClinicFile } from "@/lib/files";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!userCan(user, "patients", "VIEW")) return NextResponse.json({ error: "Nuk ke leje." }, { status: 403 });
  const { id } = await context.params;
  const patient = await prisma.patient.findFirst({
    where: { id, ...patientScope(user) },
    select: { photoPath: true },
  });
  if (!patient?.photoPath) return NextResponse.json({ error: "Fotografia mungon." }, { status: 404 });
  try {
    const bytes = await readStoredFile(patient.photoPath);
    const mime = patient.photoPath.endsWith(".png") ? "image/png" : patient.photoPath.endsWith(".webp") ? "image/webp" : "image/jpeg";
    return new NextResponse(bytes, {
      headers: { "Content-Type": mime, "Cache-Control": "private, max-age=120" },
    });
  } catch {
    return NextResponse.json({ error: "Fotografia nuk u gjet." }, { status: 404 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("patients", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const patient = await prisma.patient.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Ngarko një fotografi." }, { status: 400 });

  try {
    const saved = await saveClinicFile(auth.user.clinicId, `patients/${patient.id}`, file, "photo");
    await prisma.patient.update({ where: { id: patient.id }, data: { photoPath: saved.relative } });
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "UPDATE",
      resource: "patients",
      resourceId: patient.id,
      meta: { photo: true },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Fotografia nuk u ruajt." }, { status: 400 });
  }
}
