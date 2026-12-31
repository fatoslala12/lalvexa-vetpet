import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({
  patientId: z.string().min(1),
  modality: z.enum(["RADIOGRAPH", "ULTRASOUND"]),
  examinedAt: z.string().min(1),
  report: z.string().max(4000).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për imazherinë." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ekzaminimi i imazherisë është i paplotë." }, { status: 400 });
  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });
  const study = await prisma.imagingStudy.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      authorId: auth.user.id,
      modality: parsed.data.modality,
      examinedAt: new Date(parsed.data.examinedAt),
      report: parsed.data.report ?? "",
    },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "clinical_records", resourceId: study.id, meta: { imaging: true } });
  return NextResponse.json({ study });
}
