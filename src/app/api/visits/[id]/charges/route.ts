import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canWriteClinical } from "@/lib/clinical";
import { issueStock, resolveBranchId, StockError } from "@/lib/stock";

const schema = z.object({
  kind: z.enum(["SERVICE", "PRODUCT"]),
  serviceId: z.string().optional(),
  inventoryItemId: z.string().optional(),
  quantity: z.number().positive().max(1000).default(1),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për të regjistruar shërbime ose produkte." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Zëri i vizitës është i paplotë." }, { status: 400 });
  const { id } = await context.params;
  const visit = await prisma.visit.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { appointment: true },
  });
  if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });

  if (parsed.data.kind === "SERVICE") {
    const service = await prisma.clinicService.findFirst({
      where: { id: parsed.data.serviceId, clinicId: auth.user.clinicId, active: true },
    });
    if (!service) return NextResponse.json({ error: "Shërbimi nuk u gjet." }, { status: 404 });
    const charge = await prisma.visitCharge.create({
      data: {
        clinicId: auth.user.clinicId,
        visitId: visit.id,
        patientId: visit.patientId,
        kind: "SERVICE",
        description: service.name,
        quantity: parsed.data.quantity,
        unitPrice: service.priceAll,
        serviceId: service.id,
      },
    });
    return NextResponse.json({ charge });
  }

  const item = await prisma.inventoryItem.findFirst({
    where: { id: parsed.data.inventoryItemId, clinicId: auth.user.clinicId, active: true },
  });
  if (!item) return NextResponse.json({ error: "Produkti nuk u gjet në magazinë." }, { status: 404 });

  let charge;
  try {
    const branchId = await resolveBranchId(auth.user.clinicId, visit.appointment?.branchId);
    charge = await prisma.$transaction(async (tx) => {
      const issued = await issueStock(tx, {
        clinicId: auth.user.clinicId!,
        itemId: item.id,
        branchId,
        quantity: parsed.data.quantity,
        actorId: auth.user.id,
        reason: "Konsum gjatë vizitës",
        kind: "VISIT",
        visitId: visit.id,
      });
      return tx.visitCharge.create({
        data: {
          clinicId: auth.user.clinicId!,
          visitId: visit.id,
          patientId: visit.patientId,
          kind: "PRODUCT",
          description: item.name,
          quantity: parsed.data.quantity,
          unitPrice: item.priceAll,
          taxRate: item.taxRate,
          lotSummary: issued.lotSummary,
          inventoryItemId: item.id,
        },
      });
    });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "pharmacy",
    resourceId: item.id,
    meta: { visitId: visit.id, quantity: parsed.data.quantity },
  });
  return NextResponse.json({ charge });
}
