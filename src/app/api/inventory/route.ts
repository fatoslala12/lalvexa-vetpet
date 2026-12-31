import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { receiveStock, resolveBranchId, StockError } from "@/lib/stock";

const categories = ["MEDICINE", "VACCINE", "MEDICAL_SUPPLY", "STATIONERY", "PET_FOOD", "ACCESSORY", "HYGIENE", "OTHER"] as const;

const schema = z.object({
  name: z.string().min(2).max(80),
  sku: z.string().min(2).max(40),
  barcode: z.string().min(3).max(40).optional(),
  category: z.enum(categories),
  supplierId: z.string().optional(),
  unit: z.string().min(1).max(20).optional(),
  quantity: z.number().min(0).max(100000),
  purchasePrice: z.number().min(0).max(10000000),
  priceAll: z.number().min(0).max(10000000),
  taxRate: z.number().min(0).max(100).default(0),
  minStock: z.number().min(0).max(100000).default(0),
  lotNumber: z.string().min(1).max(40).optional(),
  expiresAt: z.string().optional(),
  petShop: z.boolean().optional(),
  branchId: z.string().optional(),
});

export async function GET(request: Request) {
  const auth = await authorize("pharmacy", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const barcode = new URL(request.url).searchParams.get("barcode")?.trim();
  if (!barcode) return NextResponse.json({ error: "Barkodi mungon." }, { status: 400 });
  const item = await prisma.inventoryItem.findFirst({
    where: { clinicId: auth.user.clinicId, barcode, active: true },
    include: { lots: { where: { quantity: { gt: 0 } }, orderBy: { expiresAt: "asc" } } },
  });
  if (!item) return NextResponse.json({ error: "Barkodi nuk u gjet." }, { status: 404 });
  return NextResponse.json({ item });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Produkti i magazinës është i paplotë." }, { status: 400 });
  if (parsed.data.supplierId) {
    const supplier = await prisma.supplier.findFirst({ where: { id: parsed.data.supplierId, clinicId: auth.user.clinicId } });
    if (!supplier) return NextResponse.json({ error: "Furnitori nuk u gjet." }, { status: 404 });
  }

  try {
    const branchId = await resolveBranchId(auth.user.clinicId, parsed.data.branchId);
    const item = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryItem.create({
        data: {
          clinicId: auth.user.clinicId!,
          supplierId: parsed.data.supplierId,
          sku: parsed.data.sku,
          barcode: parsed.data.barcode,
          name: parsed.data.name,
          category: parsed.data.category,
          unit: parsed.data.unit ?? "copë",
          quantity: 0,
          purchasePrice: parsed.data.purchasePrice,
          priceAll: parsed.data.priceAll,
          taxRate: parsed.data.taxRate,
          minStock: parsed.data.minStock,
          petShop: parsed.data.petShop ?? ["PET_FOOD", "ACCESSORY", "HYGIENE"].includes(parsed.data.category),
        },
      });
      if (parsed.data.quantity > 0) {
        await receiveStock(tx, {
          clinicId: auth.user.clinicId!,
          itemId: created.id,
          branchId,
          lotNumber: parsed.data.lotNumber ?? "LOT-FILLIM",
          expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
          quantity: parsed.data.quantity,
          unitCost: parsed.data.purchasePrice,
          actorId: auth.user.id,
          reason: "Hyrje fillestare e produktit",
        });
      }
      return created;
    });
    await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "pharmacy", resourceId: item.id });
    return NextResponse.json({ item });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Produkti nuk u ruajt. Kontrollo SKU dhe barkodin." }, { status: 409 });
  }
}
