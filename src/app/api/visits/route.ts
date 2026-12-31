import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canWriteClinical } from "@/lib/clinical";

const schema = z.object({
  patientId: z.string().min(1),
  visitType: z.string().min(2).max(80).optional(),
  complaint: z.string().min(3).max(240),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për vizitën mjekësore." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat e vizitës janë të paplota." }, { status: 400 });

  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  const visit = await prisma.visit.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      vetId: auth.user.id,
      visitedAt: new Date(),
      visitType: parsed.data.visitType ?? "Konsultë",
      complaint: parsed.data.complaint,
      diagnosis: "",
      treatment: "",
      weightKg: patient.weightKg,
      status: "DRAFT",
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clinical_records",
    resourceId: visit.id,
  });
  return NextResponse.json({ visit });
}
