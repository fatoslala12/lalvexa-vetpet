import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { resolveBranchId, StockError } from "@/lib/stock";

const schema = z.object({
  supplierId: z.string().min(1),
  branchId: z.string().optional(),
  notes: z.string().max(240).optional(),
  lines: z.array(z.object({
    itemId: z.string().min(1),
    quantity: z.number().positive().max(100000),
    unitCost: z.number().min(0).max(10000000),
    lotNumber: z.string().min(1).max(40),
    expiresAt: z.string().optional(),
  })).min(1).max(30),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Porosia e furnizimit është e paplotë." }, { status: 400 });
  const supplier = await prisma.supplier.findFirst({ where: { id: parsed.data.supplierId, clinicId: auth.user.clinicId } });
  if (!supplier) return NextResponse.json({ error: "Furnitori nuk u gjet." }, { status: 404 });
  const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))];
  const items = await prisma.inventoryItem.count({ where: { clinicId: auth.user.clinicId, id: { in: itemIds } } });
  if (items !== itemIds.length) return NextResponse.json({ error: "Një produkt i porosisë nuk u gjet." }, { status: 404 });

  try {
    const branchId = await resolveBranchId(auth.user.clinicId, parsed.data.branchId);
    const order = await prisma.purchaseOrder.create({
      data: {
        clinicId: auth.user.clinicId,
        supplierId: supplier.id,
        branchId,
        createdById: auth.user.id,
        notes: parsed.data.notes ?? "",
        lines: {
          create: parsed.data.lines.map((line) => ({
            itemId: line.itemId,
            quantity: line.quantity,
            unitCost: line.unitCost,
            lotNumber: line.lotNumber,
            expiresAt: line.expiresAt ? new Date(line.expiresAt) : null,
          })),
        },
      },
    });
    await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "pharmacy", resourceId: order.id, meta: { purchase: true } });
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
