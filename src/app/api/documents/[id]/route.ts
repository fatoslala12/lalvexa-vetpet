import { NextResponse } from "next/server";
import { getSessionUser, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readStoredFile } from "@/lib/files";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user?.clinicId) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  const { id } = await context.params;
  const document = await prisma.clinicalDocument.findFirst({
    where: { id, clinicId: user.clinicId, deletedAt: null },
  });
  if (!document) return NextResponse.json({ error: "Dokumenti nuk u gjet." }, { status: 404 });

  const canSeePatient = document.patientId && userCan(user, "patients", "VIEW");
  const canSeeClient = document.clientId && userCan(user, "clients", "VIEW");
  if (!canSeePatient && !canSeeClient) {
    return NextResponse.json({ error: "Nuk ke leje për këtë dokument." }, { status: 403 });
  }
  if (user.role === "PET_OWNER") {
    const owned = await prisma.patient.findFirst({
      where: {
        clinicId: user.clinicId,
        clientId: user.clientId ?? "__none__",
        OR: [{ id: document.patientId ?? "__none__" }, { clientId: document.clientId ?? "__none__" }],
      },
    });
    if (!owned && document.clientId !== user.clientId) {
      return NextResponse.json({ error: "Dokumenti nuk u gjet." }, { status: 404 });
    }
  }

  try {
    const bytes = await readStoredFile(document.filePath);
    await writeAudit({
      clinicId: user.clinicId,
      actorId: user.id,
      action: "VIEW",
      resource: document.patientId ? "patients" : "clients",
      resourceId: document.id,
      meta: { document: true },
    });
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Disposition": `inline; filename="${document.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch {
    return NextResponse.json({ error: "Skedari nuk u gjet." }, { status: 404 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const user = await getSessionUser();
  if (!user?.clinicId) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!userCan(user, "patients", "ARCHIVE") && !userCan(user, "clients", "UPDATE")) {
    return NextResponse.json({ error: "Nuk ke leje për ta arkivuar dokumentin." }, { status: 403 });
  }
  const { id } = await context.params;
  const document = await prisma.clinicalDocument.findFirst({
    where: { id, clinicId: user.clinicId, deletedAt: null },
  });
  if (!document) return NextResponse.json({ error: "Dokumenti nuk u gjet." }, { status: 404 });
  await prisma.clinicalDocument.update({ where: { id: document.id }, data: { deletedAt: new Date() } });
  await writeAudit({
    clinicId: user.clinicId,
    actorId: user.id,
    action: "ARCHIVE",
    resource: document.patientId ? "patients" : "clients",
    resourceId: document.id,
  });
  return NextResponse.json({ ok: true, archived: true });
}
