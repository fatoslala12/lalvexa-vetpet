import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { issueStock, lineTotal, resolveBranchId, StockError } from "@/lib/stock";

const schema = z.object({
  branchId: z.string().optional(),
  clientId: z.string().optional(),
  lines: z.array(z.object({ itemId: z.string().min(1), quantity: z.number().positive().max(1000) })).min(1).max(40),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  if (!auth.user.modules.includes("petshop")) {
    return NextResponse.json({ error: "Pet Shop nuk është aktiv për këtë klinikë." }, { status: 403 });
  }
  const clinic = await prisma.clinic.findUnique({ where: { id: auth.user.clinicId } });
  if (!clinic?.petShopEnabled) return NextResponse.json({ error: "Pet Shop nuk është aktiv për këtë klinikë." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Shitja është e paplotë." }, { status: 400 });

  try {
    const branchId = await resolveBranchId(auth.user.clinicId, parsed.data.branchId);
    const sale = await prisma.$transaction(async (tx) => {
      let clientId = parsed.data.clientId;
      if (clientId) {
        const client = await tx.client.findFirst({ where: { id: clientId, clinicId: auth.user.clinicId! } });
        if (!client) throw new StockError("Klienti nuk u gjet.", 404);
      } else {
        const walkIn = await tx.client.findFirst({ where: { clinicId: auth.user.clinicId!, fullName: "Shitje në sportel" } });
        clientId = walkIn?.id ?? (await tx.client.create({
          data: { clinicId: auth.user.clinicId!, fullName: "Shitje në sportel", phone: "000000000", city: clinic.city },
        })).id;
      }

      const prepared = [];
      for (const line of parsed.data.lines) {
        const item = await tx.inventoryItem.findFirst({
          where: { id: line.itemId, clinicId: auth.user.clinicId!, active: true, petShop: true },
        });
        if (!item) throw new StockError("Produkti nuk shitet në Pet Shop.", 404);
        prepared.push({ item, quantity: line.quantity });
      }

      const totals = prepared.reduce(
        (sum, line) => {
          const priced = lineTotal(line.quantity, Number(line.item.priceAll), Number(line.item.taxRate));
          return { net: sum.net + priced.net, tax: sum.tax + priced.tax, gross: sum.gross + priced.gross };
        },
        { net: 0, tax: 0, gross: 0 },
      );
      const count = await tx.invoice.count({ where: { clinicId: auth.user.clinicId! } });
      const issuedAt = new Date();
      const invoice = await tx.invoice.create({
        data: {
          clinicId: auth.user.clinicId!,
          clientId: clientId!,
          number: `PS-${issuedAt.getFullYear()}-${String(count + 1).padStart(4, "0")}`,
          status: "PAID",
          issuedAt,
          dueAt: issuedAt,
          paidAt: issuedAt,
          taxTotal: totals.tax,
          paidAmount: totals.gross,
          fiscalState: "NOT_FISCALIZED",
          notes: "Shitje Pet Shop",
          items: {
            create: prepared.map((line) => {
              const whole = Number.isInteger(line.quantity) && line.quantity >= 1;
              return {
                description: whole ? line.item.name : `${line.item.name} × ${line.quantity}`,
                quantity: whole ? line.quantity : 1,
                unitPrice: whole ? line.item.priceAll : Number(line.item.priceAll) * line.quantity,
                taxRate: line.item.taxRate,
              };
            }),
          },
        },
      });
      const cash = await tx.cashSession.findFirst({ where: { clinicId: auth.user.clinicId!, status: "OPEN" }, orderBy: { openedAt: "desc" } });
      const paymentCount = await tx.payment.count({ where: { clinicId: auth.user.clinicId! } });
      await tx.payment.create({
        data: {
          clinicId: auth.user.clinicId!,
          invoiceId: invoice.id,
          actorId: auth.user.id,
          cashSessionId: cash?.id,
          number: `MP-${issuedAt.getFullYear()}-${String(paymentCount + 1).padStart(4, "0")}`,
          method: "CASH",
          amount: totals.gross,
          note: `Shitje Pet Shop ${invoice.number}`,
        },
      });
      const created = await tx.posSale.create({
        data: {
          clinicId: auth.user.clinicId!,
          branchId,
          actorId: auth.user.id,
          invoiceId: invoice.id,
          total: totals.gross,
          taxTotal: totals.tax,
        },
      });
      for (const line of prepared) {
        const issued = await issueStock(tx, {
          clinicId: auth.user.clinicId!,
          itemId: line.item.id,
          branchId,
          quantity: line.quantity,
          actorId: auth.user.id,
          reason: `Shitje Pet Shop ${invoice.number}`,
          kind: "SALE",
          invoiceId: invoice.id,
          posSaleId: created.id,
        });
        await tx.posSaleLine.create({
          data: {
            saleId: created.id,
            itemId: line.item.id,
            lotId: issued.taken[0]?.lotId,
            description: `${line.item.name} · ${issued.lotSummary}`,
            quantity: line.quantity,
            unitPrice: line.item.priceAll,
            taxRate: line.item.taxRate,
          },
        });
      }
      return { sale: created, invoice };
    });
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "CREATE",
      resource: "invoices",
      resourceId: sale.invoice.id,
      meta: { pos: true, total: Number(sale.sale.total) },
    });
    return NextResponse.json(sale);
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
