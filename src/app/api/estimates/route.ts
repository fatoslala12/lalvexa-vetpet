import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { nextNumber } from "@/lib/finance";

const schema = z.object({
  clientId: z.string().min(1),
  patientId: z.string().optional(),
  notes: z.string().max(240).optional(),
  validUntil: z.string().min(8),
  lines: z.array(z.object({
    serviceId: z.string().optional(),
    description: z.string().min(2).max(120),
    quantity: z.number().positive().max(1000),
    unitPrice: z.number().min(0).max(10000000),
    taxRate: z.number().min(0).max(100).default(0),
  })).min(1).max(20),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Preventivi është i paplotë." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: parsed.data.clientId, clinicId: auth.user.clinicId } });
  if (!client) return NextResponse.json({ error: "Klienti nuk u gjet." }, { status: 404 });
  if (parsed.data.patientId) {
    const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId, clientId: client.id } });
    if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });
  }
  const estimate = await prisma.$transaction(async (tx) =>
    tx.estimate.create({
      data: {
        clinicId: auth.user.clinicId!,
        clientId: client.id,
        patientId: parsed.data.patientId,
        createdById: auth.user.id,
        number: await nextNumber(tx, auth.user.clinicId!, "PV"),
        notes: parsed.data.notes ?? "",
        validUntil: new Date(parsed.data.validUntil),
        lines: { create: parsed.data.lines },
      },
    }),
  );
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "invoices", resourceId: estimate.id, meta: { estimate: true } });
  return NextResponse.json({ estimate });
}
