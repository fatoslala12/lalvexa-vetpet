import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { addDays, canApproveClinical, canWriteClinical } from "@/lib/clinical";

const schema = z.object({
  patientId: z.string().min(1),
  protocolId: z.string().min(1),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për planin e vaksinimit." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Plani i vaksinimit është i paplotë." }, { status: 400 });

  const [patient, protocol] = await Promise.all([
    prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } }),
    prisma.vaccineProtocol.findFirst({
      where: { id: parsed.data.protocolId, clinicId: auth.user.clinicId, active: true },
      include: { doses: { orderBy: { sequence: "asc" } } },
    }),
  ]);
  if (!patient || !protocol) return NextResponse.json({ error: "Kafsha ose skema nuk u gjet." }, { status: 404 });
  if (!protocol.approvedAt) {
    return NextResponse.json({ error: "Skema e vaksinimit duhet të miratohet nga veterineri para se të përdoret." }, { status: 409 });
  }
  if (protocol.species !== patient.species) {
    return NextResponse.json({ error: "Skema nuk i përgjigjet llojit të kafshës." }, { status: 400 });
  }

  const start = patient.birthDate ?? new Date();
  const now = new Date();
  const created = [];
  let previousDue: Date | null = null;
  for (const dose of protocol.doses) {
    let dueAt: Date = dose.ageWeeks != null
      ? addDays(start, dose.ageWeeks * 7)
      : addDays(previousDue ?? now, dose.intervalDays ?? 21);
    if (dueAt < now) {
      dueAt = previousDue ? addDays(previousDue, dose.intervalDays ?? 21) : now;
    }
    previousDue = dueAt;
    created.push(await prisma.vaccinePlanItem.create({
      data: {
        clinicId: auth.user.clinicId,
        patientId: patient.id,
        protocolId: protocol.id,
        vaccineType: dose.vaccineType,
        dueAt,
        status: "PROPOSED",
      },
    }));
  }
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clinical_records",
    resourceId: protocol.id,
    meta: { proposed: created.length, approvedByVet: canApproveClinical(auth.user) },
  });
  return NextResponse.json({ items: created });
}
