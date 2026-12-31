import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { expectedCash, methodLabel } from "@/lib/finance";
import { renderCashReportPdf } from "@/lib/finance-pdf";
import { formatDateTime, formatMoney } from "@/lib/format";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorize("invoices", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const session = await prisma.cashSession.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: {
      clinic: true,
      branch: true,
      payments: { where: { method: "CASH" }, include: { invoice: true } },
      refunds: { where: { method: "CASH" } },
      expenses: { where: { method: "CASH" } },
    },
  });
  if (!session) return NextResponse.json({ error: "Arka nuk u gjet." }, { status: 404 });
  const expected = session.expectedCash != null ? Number(session.expectedCash) : await prisma.$transaction((tx) => expectedCash(tx, session.id, Number(session.openingFloat)));
  const lines = [
    ...session.payments.map((row) => `${formatDateTime(row.paidAt)} · Hyrje · ${row.invoice.number} · ${formatMoney(Number(row.amount))}`),
    ...session.refunds.map((row) => `${formatDateTime(row.createdAt)} · Rimbursim · ${formatMoney(Number(row.amount))}`),
    ...session.expenses.map((row) => `${formatDateTime(row.spentAt)} · Shpenzim · ${row.description} · ${formatMoney(Number(row.amount))}`),
  ];
  void methodLabel;
  const pdf = await renderCashReportPdf({
    clinic: session.clinic,
    branch: session.branch.name,
    openedAt: session.openedAt,
    closedAt: session.closedAt,
    openingFloat: Number(session.openingFloat),
    expectedCash: expected,
    countedCash: session.countedCash == null ? null : Number(session.countedCash),
    difference: session.difference == null ? null : Number(session.difference),
    lines,
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename=arka-${session.id}.pdf` },
  });
}
