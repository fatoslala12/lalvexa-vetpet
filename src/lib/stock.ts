import type { Prisma, StockMoveKind } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type Tx = Prisma.TransactionClient;

export class StockError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

function tiraneDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Tirane",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function isExpired(expiresAt: Date | null | undefined, now = new Date()) {
  return Boolean(expiresAt && tiraneDay(expiresAt) < tiraneDay(now));
}

export function lineTotal(quantity: number, unitPrice: number, taxRate: number) {
  const net = quantity * unitPrice;
  const tax = net * (taxRate / 100);
  return { net, tax, gross: net + tax };
}

export async function resolveBranchId(clinicId: string, preferred?: string | null) {
  if (preferred) {
    const branch = await prisma.branch.findFirst({ where: { id: preferred, clinicId, active: true } });
    if (branch) return branch.id;
  }
  const branch = await prisma.branch.findFirst({ where: { clinicId, active: true }, orderBy: { createdAt: "asc" } });
  if (!branch) throw new StockError("Klinika nuk ka degë për magazinën.", 400);
  return branch.id;
}

async function refreshItemQuantity(tx: Tx, itemId: string) {
  const lots = await tx.stockLot.findMany({ where: { itemId }, select: { quantity: true } });
  const quantity = lots.reduce((sum, lot) => sum + Number(lot.quantity), 0);
  await tx.inventoryItem.update({ where: { id: itemId }, data: { quantity } });
  return quantity;
}

export async function receiveStock(
  tx: Tx,
  input: {
    clinicId: string;
    itemId: string;
    branchId: string;
    lotNumber: string;
    expiresAt?: Date | null;
    quantity: number;
    unitCost?: number;
    actorId: string;
    reason: string;
    kind?: StockMoveKind;
    purchaseOrderId?: string;
  },
) {
  if (input.quantity <= 0) throw new StockError("Sasia e hyrjes duhet të jetë pozitive.", 400);
  const item = await tx.inventoryItem.findFirst({ where: { id: input.itemId, clinicId: input.clinicId, active: true } });
  if (!item) throw new StockError("Produkti nuk u gjet.", 404);
  const lotNumber = input.lotNumber.trim();
  if (lotNumber.length < 1) throw new StockError("Numri i lotit mungon.", 400);

  const existing = await tx.stockLot.findUnique({
    where: { itemId_branchId_lotNumber: { itemId: item.id, branchId: input.branchId, lotNumber } },
  });
  const lot = existing
    ? await tx.stockLot.update({
        where: { id: existing.id },
        data: {
          quantity: { increment: input.quantity },
          expiresAt: existing.expiresAt ?? input.expiresAt ?? null,
        },
      })
    : await tx.stockLot.create({
        data: {
          clinicId: input.clinicId,
          itemId: item.id,
          branchId: input.branchId,
          lotNumber,
          expiresAt: input.expiresAt ?? null,
          quantity: input.quantity,
        },
      });

  await refreshItemQuantity(tx, item.id);
  await tx.stockMovement.create({
    data: {
      clinicId: input.clinicId,
      itemId: item.id,
      lotId: lot.id,
      branchId: input.branchId,
      actorId: input.actorId,
      kind: input.kind ?? "IN",
      quantity: input.quantity,
      unitCost: input.unitCost ?? item.purchasePrice,
      reason: input.reason,
      purchaseOrderId: input.purchaseOrderId,
    },
  });
  return lot;
}

export async function issueStock(
  tx: Tx,
  input: {
    clinicId: string;
    itemId: string;
    branchId: string;
    quantity: number;
    actorId: string;
    reason: string;
    kind: StockMoveKind;
    visitId?: string;
    invoiceId?: string;
    posSaleId?: string;
    lotId?: string;
  },
) {
  if (input.quantity <= 0) throw new StockError("Sasia e daljes duhet të jetë pozitive.", 400);
  const item = await tx.inventoryItem.findFirst({ where: { id: input.itemId, clinicId: input.clinicId, active: true } });
  if (!item) throw new StockError("Produkti nuk u gjet.", 404);

  const lots = await tx.stockLot.findMany({
    where: {
      clinicId: input.clinicId,
      itemId: item.id,
      branchId: input.branchId,
      quantity: { gt: 0 },
      ...(input.lotId ? { id: input.lotId } : {}),
    },
    orderBy: [{ expiresAt: "asc" }, { createdAt: "asc" }],
  });

  const usable = lots.filter((lot) => !isExpired(lot.expiresAt));
  const expiredQty = lots.filter((lot) => isExpired(lot.expiresAt)).reduce((sum, lot) => sum + Number(lot.quantity), 0);
  const usableQty = usable.reduce((sum, lot) => sum + Number(lot.quantity), 0);
  if (usableQty < input.quantity) {
    if (expiredQty > 0 && usableQty + expiredQty >= input.quantity) {
      throw new StockError("Loti i skaduar është i bllokuar dhe nuk mund të përdoret.");
    }
    throw new StockError("Sasia në magazinë nuk mjafton.");
  }

  let remaining = input.quantity;
  const taken: Array<{ lotId: string; lotNumber: string; quantity: number }> = [];
  for (const lot of usable) {
    if (remaining <= 0) break;
    const take = Math.min(Number(lot.quantity), remaining);
    const updated = await tx.stockLot.updateMany({
      where: { id: lot.id, quantity: { gte: take } },
      data: { quantity: { decrement: take } },
    });
    if (updated.count !== 1) throw new StockError("Sasia në magazinë nuk mjafton.");
    await tx.stockMovement.create({
      data: {
        clinicId: input.clinicId,
        itemId: item.id,
        lotId: lot.id,
        branchId: input.branchId,
        actorId: input.actorId,
        kind: input.kind,
        quantity: take,
        unitCost: item.purchasePrice,
        reason: input.reason,
        visitId: input.visitId,
        invoiceId: input.invoiceId,
        posSaleId: input.posSaleId,
      },
    });
    taken.push({ lotId: lot.id, lotNumber: lot.lotNumber, quantity: take });
    remaining -= take;
  }

  await refreshItemQuantity(tx, item.id);
  return { item, taken, lotSummary: taken.map((row) => `${row.lotNumber} × ${row.quantity}`).join(", ") };
}

export async function transferStock(
  tx: Tx,
  input: {
    clinicId: string;
    itemId: string;
    fromBranchId: string;
    toBranchId: string;
    lotId: string;
    quantity: number;
    actorId: string;
    reason: string;
  },
) {
  if (input.fromBranchId === input.toBranchId) throw new StockError("Transferimi kërkon dy degë të ndryshme.", 400);
  const lot = await tx.stockLot.findFirst({
    where: { id: input.lotId, clinicId: input.clinicId, itemId: input.itemId, branchId: input.fromBranchId },
  });
  if (!lot) throw new StockError("Loti nuk u gjet në degën e nisjes.", 404);
  if (Number(lot.quantity) < input.quantity) throw new StockError("Loti nuk ka sasi të mjaftueshme.");

  const updated = await tx.stockLot.updateMany({
    where: { id: lot.id, quantity: { gte: input.quantity } },
    data: { quantity: { decrement: input.quantity } },
  });
  if (updated.count !== 1) throw new StockError("Loti nuk ka sasi të mjaftueshme.");

  const destination = await tx.stockLot.findUnique({
    where: { itemId_branchId_lotNumber: { itemId: input.itemId, branchId: input.toBranchId, lotNumber: lot.lotNumber } },
  });
  const target = destination
    ? await tx.stockLot.update({ where: { id: destination.id }, data: { quantity: { increment: input.quantity } } })
    : await tx.stockLot.create({
        data: {
          clinicId: input.clinicId,
          itemId: input.itemId,
          branchId: input.toBranchId,
          lotNumber: lot.lotNumber,
          expiresAt: lot.expiresAt,
          quantity: input.quantity,
        },
      });

  await refreshItemQuantity(tx, input.itemId);
  await tx.stockMovement.create({
    data: {
      clinicId: input.clinicId,
      itemId: input.itemId,
      lotId: lot.id,
      branchId: input.fromBranchId,
      toBranchId: input.toBranchId,
      actorId: input.actorId,
      kind: "TRANSFER",
      quantity: input.quantity,
      reason: input.reason,
    },
  });
  return target;
}

export async function adjustLot(
  tx: Tx,
  input: {
    clinicId: string;
    lotId: string;
    countedQty: number;
    actorId: string;
    reason: string;
    kind?: StockMoveKind;
  },
) {
  if (input.reason.trim().length < 3) throw new StockError("Korrigjimi duhet të dokumentohet.", 400);
  if (input.countedQty < 0) throw new StockError("Sasia e numëruar nuk mund të jetë negative.", 400);
  const lot = await tx.stockLot.findFirst({ where: { id: input.lotId, clinicId: input.clinicId } });
  if (!lot) throw new StockError("Loti nuk u gjet.", 404);
  const delta = input.countedQty - Number(lot.quantity);
  await tx.stockLot.update({ where: { id: lot.id }, data: { quantity: input.countedQty } });
  await refreshItemQuantity(tx, lot.itemId);
  if (delta !== 0) {
    await tx.stockMovement.create({
      data: {
        clinicId: input.clinicId,
        itemId: lot.itemId,
        lotId: lot.id,
        branchId: lot.branchId,
        actorId: input.actorId,
        kind: input.kind ?? "ADJUST",
        quantity: delta,
        reason: input.reason,
      },
    });
  }
  return { lotId: lot.id, delta };
}
