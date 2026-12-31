import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  weightKg: z.number().positive().max(2000),
  note: z.string().max(200).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("patients", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pesha është e pavlefshme." }, { status: 400 });

  const patient = await prisma.patient.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  const entry = await prisma.weightEntry.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      authorId: auth.user.id,
      weightKg: parsed.data.weightKg,
      measuredAt: new Date(),
      note: parsed.data.note,
    },
  });
  await prisma.patient.update({ where: { id: patient.id }, data: { weightKg: parsed.data.weightKg } });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "patients",
    resourceId: patient.id,
    meta: { weightKg: parsed.data.weightKg },
  });
  return NextResponse.json({ entry });
}
