import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { receiveStock, StockError } from "@/lib/stock";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const order = await prisma.purchaseOrder.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { lines: true },
  });
  if (!order) return NextResponse.json({ error: "Porosia nuk u gjet." }, { status: 404 });
  if (order.status !== "ORDERED") return NextResponse.json({ error: "Kjo porosi nuk mund të merret." }, { status: 409 });

  try {
    await prisma.$transaction(async (tx) => {
      for (const line of order.lines) {
        await receiveStock(tx, {
          clinicId: auth.user.clinicId!,
          itemId: line.itemId,
          branchId: order.branchId,
          lotNumber: line.lotNumber,
          expiresAt: line.expiresAt,
          quantity: Number(line.quantity),
          unitCost: Number(line.unitCost),
          actorId: auth.user.id,
          reason: "Marrje e porosisë së furnizimit",
          purchaseOrderId: order.id,
        });
        await tx.inventoryItem.update({ where: { id: line.itemId }, data: { purchasePrice: line.unitCost } });
      }
      await tx.purchaseOrder.update({ where: { id: order.id }, data: { status: "RECEIVED", receivedAt: new Date() } });
    });
    await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "UPDATE", resource: "pharmacy", resourceId: order.id, meta: { received: true } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
