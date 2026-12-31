import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canApproveClinical } from "@/lib/clinical";

const schema = z.object({
  patientId: z.string().min(1),
  visitId: z.string().optional(),
  kind: z.enum(["DEWORMING", "PERIODIC", "ANTIPARASITIC"]),
  product: z.string().min(2).max(80),
  dose: z.string().min(1).max(80),
  givenAt: z.string().min(1),
  nextDueAt: z.string().optional(),
  notes: z.string().max(240).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Trajtimin parandalues e regjistron veterineri." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Regjistrimi kërkon produkt dhe dozë të vendosur nga veterineri." }, { status: 400 });
  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });
  if (parsed.data.visitId) {
    const visit = await prisma.visit.findFirst({
      where: { id: parsed.data.visitId, clinicId: auth.user.clinicId, patientId: patient.id },
    });
    if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  }

  const record = await prisma.preventiveCare.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      visitId: parsed.data.visitId,
      vetId: auth.user.id,
      kind: parsed.data.kind,
      product: parsed.data.product,
      dose: parsed.data.dose,
      givenAt: new Date(parsed.data.givenAt),
      nextDueAt: parsed.data.nextDueAt ? new Date(parsed.data.nextDueAt) : null,
      notes: parsed.data.notes,
    },
  });
  return NextResponse.json({ record });
}
