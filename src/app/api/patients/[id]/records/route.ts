import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  kind: z.enum(["VISIT", "VACCINE", "TREATMENT", "PRESCRIPTION", "LAB", "SURGERY", "NOTE"]),
  title: z.string().min(2).max(120),
  body: z.string().min(2).max(4000),
  occurredAt: z.string().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Shënimi klinik është i paplotë." }, { status: 400 });

  const patient = await prisma.patient.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  const record = await prisma.medicalRecord.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      authorId: auth.user.id,
      kind: parsed.data.kind,
      title: parsed.data.title,
      body: parsed.data.body,
      occurredAt: parsed.data.occurredAt ? new Date(parsed.data.occurredAt) : new Date(),
      versions: {
        create: {
          version: 1,
          authorId: auth.user.id,
          snapshot: { title: parsed.data.title, body: parsed.data.body, kind: parsed.data.kind },
        },
      },
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clinical_records",
    resourceId: record.id,
  });
  return NextResponse.json({ record });
}
