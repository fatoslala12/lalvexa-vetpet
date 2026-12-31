import type { PaymentMethod, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { invoiceTotal } from "@/lib/queries";

type Tx = Prisma.TransactionClient;

export class FinanceError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

export const methodLabel: Record<PaymentMethod, string> = {
  CASH: "Cash",
  CARD: "Kartë",
  TRANSFER: "Transfertë bankare",
  OTHER: "Të tjera",
};

export const packageKindLabel = {
  ANNUAL_CHECK: "Paketa kontrolli vjetor",
  VACCINATION: "Paketa vaksinimi",
  PERIODIC: "Paketa kujdesi periodik",
  CUSTOM: "Paketë e personalizuar",
} as const;

export function money(value: number) {
  return Math.round(value * 100) / 100;
}

export function invoiceBalance(invoice: {
  items: { quantity: number; unitPrice: { toString(): string } | number; taxRate?: { toString(): string } | number | null }[];
  discountAmount?: { toString(): string } | number | null;
  paidAmount?: { toString(): string } | number | null;
}) {
  const total = invoiceTotal(invoice.items, invoice.discountAmount);
  const paid = Number(invoice.paidAmount ?? 0);
  return { total, paid, remaining: money(Math.max(0, total - paid)) };
}

export async function nextNumber(tx: Tx, clinicId: string, prefix: string) {
  const year = new Date().getFullYear();
  if (prefix === "FT") {
    const count = await tx.invoice.count({ where: { clinicId } });
    return `LV-${year}-${String(count + 1).padStart(4, "0")}`;
  }
  if (prefix === "PV") {
    const count = await tx.estimate.count({ where: { clinicId } });
    return `PV-${year}-${String(count + 1).padStart(4, "0")}`;
  }
  const count = await tx.payment.count({ where: { clinicId } });
  return `MP-${year}-${String(count + 1).padStart(4, "0")}`;
}

export async function openCashSession(tx: Tx, clinicId: string, branchId?: string | null) {
  return tx.cashSession.findFirst({
    where: { clinicId, status: "OPEN", ...(branchId ? { branchId } : {}) },
    orderBy: { openedAt: "desc" },
  });
}

export async function expectedCash(tx: Tx, sessionId: string, openingFloat: number) {
  const [payments, refunds, expenses] = await Promise.all([
    tx.payment.findMany({ where: { cashSessionId: sessionId, method: "CASH" }, select: { amount: true } }),
    tx.refund.findMany({ where: { cashSessionId: sessionId, method: "CASH" }, select: { amount: true } }),
    tx.expense.findMany({ where: { cashSessionId: sessionId, method: "CASH" }, select: { amount: true } }),
  ]);
  const incoming = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const outgoing = [...refunds, ...expenses].reduce((sum, row) => sum + Number(row.amount), 0);
  return money(openingFloat + incoming - outgoing);
}

export async function createVisitDraft(
  tx: Tx,
  input: { clinicId: string; visitId: string },
) {
  const existing = await tx.invoice.findFirst({ where: { clinicId: input.clinicId, visitId: input.visitId } });
  if (existing) return existing;
  const visit = await tx.visit.findFirst({
    where: { id: input.visitId, clinicId: input.clinicId },
    include: { patient: true, charges: { where: { invoiceId: null } } },
  });
  if (!visit) throw new FinanceError("Vizita nuk u gjet.", 404);
  if (visit.charges.length === 0) throw new FinanceError("Nuk ka shërbime ose produkte për faturim.", 400);

  const issuedAt = new Date();
  const taxTotal = visit.charges.reduce((sum, charge) => {
    const net = Number(charge.quantity) * Number(charge.unitPrice);
    return sum + net * (Number(charge.taxRate) / 100);
  }, 0);
  const invoice = await tx.invoice.create({
    data: {
      clinicId: input.clinicId,
      clientId: visit.patient.clientId,
      patientId: visit.patientId,
      visitId: visit.id,
      number: await nextNumber(tx, input.clinicId, "FT"),
      status: "DRAFT",
      issuedAt,
      dueAt: new Date(issuedAt.getTime() + 7 * 24 * 60 * 60 * 1000),
      taxTotal: money(taxTotal),
      fiscalState: "NOT_FISCALIZED",
      notes: `Draft nga vizita e ${visit.patient.name}`,
      items: {
        create: visit.charges.map((charge) => {
          const quantity = Number(charge.quantity);
          const whole = Number.isInteger(quantity) && quantity >= 1;
          const lot = charge.lotSummary ? ` · lot ${charge.lotSummary}` : "";
          return {
            description: `${whole ? charge.description : `${charge.description} × ${charge.quantity.toString()}`}${lot}`,
            quantity: whole ? quantity : 1,
            unitPrice: whole ? charge.unitPrice : Number(charge.unitPrice) * quantity,
            taxRate: charge.taxRate,
          };
        }),
      },
    },
  });
  await tx.visitCharge.updateMany({
    where: { id: { in: visit.charges.map((charge) => charge.id) } },
    data: { invoiceId: invoice.id },
  });
  await tx.stockMovement.updateMany({
    where: { clinicId: input.clinicId, visitId: visit.id, invoiceId: null },
    data: { invoiceId: invoice.id },
  });
  return invoice;
}

export async function recordPayment(
  tx: Tx,
  input: {
    clinicId: string;
    invoiceId: string;
    actorId: string;
    amount?: number;
    method: PaymentMethod;
    note?: string;
  },
) {
  const invoice = await tx.invoice.findFirst({
    where: { id: input.invoiceId, clinicId: input.clinicId },
    include: { items: true },
  });
  if (!invoice) throw new FinanceError("Fatura nuk u gjet.", 404);
  if (invoice.status === "DRAFT") throw new FinanceError("Drafti duhet lëshuar para pagesës.");
  if (invoice.status === "PAID" || invoice.status === "VOID") throw new FinanceError("Kjo faturë nuk pranon pagesë.");

  const balance = invoiceBalance(invoice);
  const amount = money(input.amount ?? balance.remaining);
  if (amount <= 0) throw new FinanceError("Shuma e pagesës duhet të jetë pozitive.", 400);
  if (amount - balance.remaining > 0.009) throw new FinanceError("Pagesa e kalon detyrimin e mbetur.");

  let cashSessionId: string | undefined;
  if (input.method === "CASH") {
    const session = await openCashSession(tx, input.clinicId);
    if (!session) throw new FinanceError("Hap kasën para pagesës cash.");
    cashSessionId = session.id;
  }

  const payment = await tx.payment.create({
    data: {
      clinicId: input.clinicId,
      invoiceId: invoice.id,
      actorId: input.actorId,
      cashSessionId,
      number: await nextNumber(tx, input.clinicId, "MP"),
      method: input.method,
      amount,
      note: input.note ?? "",
    },
  });
  const paidAmount = money(balance.paid + amount);
  const settled = paidAmount + 0.009 >= balance.total;
  const updated = await tx.invoice.update({
    where: { id: invoice.id },
    data: {
      paidAmount,
      status: settled ? "PAID" : invoice.status === "OVERDUE" ? "OVERDUE" : "ISSUED",
      paidAt: settled ? new Date() : null,
    },
  });
  return { payment, invoice: updated };
}

export async function recordRefund(
  tx: Tx,
  input: {
    clinicId: string;
    invoiceId: string;
    actorId: string;
    amount: number;
    method: PaymentMethod;
    reason: string;
  },
) {
  if (input.reason.trim().length < 3) throw new FinanceError("Rimbursimi duhet të dokumentohet.", 400);
  const invoice = await tx.invoice.findFirst({
    where: { id: input.invoiceId, clinicId: input.clinicId },
    include: { items: true },
  });
  if (!invoice) throw new FinanceError("Fatura nuk u gjet.", 404);
  const amount = money(input.amount);
  if (amount <= 0) throw new FinanceError("Shuma e rimbursimit duhet të jetë pozitive.", 400);
  if (amount - Number(invoice.paidAmount) > 0.009) throw new FinanceError("Rimbursimi e kalon shumën e arkëtuar.");

  let cashSessionId: string | undefined;
  if (input.method === "CASH") {
    const session = await openCashSession(tx, input.clinicId);
    if (!session) throw new FinanceError("Hap kasën para rimbursimit cash.");
    cashSessionId = session.id;
  }

  const refund = await tx.refund.create({
    data: {
      clinicId: input.clinicId,
      invoiceId: invoice.id,
      actorId: input.actorId,
      cashSessionId,
      method: input.method,
      amount,
      reason: input.reason.trim(),
    },
  });
  const paidAmount = money(Number(invoice.paidAmount) - amount);
  const total = invoiceBalance({ ...invoice, paidAmount }).total;
  const updated = await tx.invoice.update({
    where: { id: invoice.id },
    data: {
      paidAmount,
      status: paidAmount + 0.009 >= total ? "PAID" : invoice.dueAt < new Date() ? "OVERDUE" : "ISSUED",
      paidAt: paidAmount + 0.009 >= total ? invoice.paidAt : null,
    },
  });
  return { refund, invoice: updated };
}

export async function clinicFinanceSummary(clinicId: string, from: Date, to: Date) {
  const [payments, refunds, expenses, invoices, openCash] = await Promise.all([
    prisma.payment.findMany({ where: { clinicId, paidAt: { gte: from, lt: to } } }),
    prisma.refund.findMany({ where: { clinicId, createdAt: { gte: from, lt: to } } }),
    prisma.expense.findMany({ where: { clinicId, spentAt: { gte: from, lt: to } }, include: { supplier: true } }),
    prisma.invoice.findMany({
      where: { clinicId, status: { in: ["ISSUED", "OVERDUE"] } },
      include: { items: true, client: true },
    }),
    prisma.cashSession.findFirst({ where: { clinicId, status: "OPEN" }, include: { branch: true } }),
  ]);
  const collected = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const refunded = refunds.reduce((sum, row) => sum + Number(row.amount), 0);
  const spent = expenses.reduce((sum, row) => sum + Number(row.amount), 0);
  const revenue = money(collected - refunded);
  const receivables = invoices.reduce((sum, invoice) => sum + invoiceBalance(invoice).remaining, 0);
  return {
    revenue,
    collected: money(collected),
    refunded: money(refunded),
    expenses: money(spent),
    margin: money(revenue - spent),
    receivables: money(receivables),
    payments,
    refunds,
    expenseRows: expenses,
    openInvoices: invoices,
    openCash,
  };
}
