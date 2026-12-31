import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { clinicFinanceSummary } from "@/lib/finance";
import { renderFinanceReportPdf } from "@/lib/finance-pdf";
import { startOfTiraneDay, addDays } from "@/lib/format";

export async function GET() {
  const auth = await authorize("reports", "EXPORT");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const clinic = await prisma.clinic.findUnique({ where: { id: auth.user.clinicId } });
  if (!clinic) return NextResponse.json({ error: "Klinika nuk u gjet." }, { status: 404 });
  const to = addDays(startOfTiraneDay(), 1);
  const from = addDays(to, -30);
  const summary = await clinicFinanceSummary(auth.user.clinicId, from, to);
  const pdf = await renderFinanceReportPdf({
    clinic,
    from,
    to,
    revenue: summary.revenue,
    expenses: summary.expenses,
    margin: summary.margin,
    receivables: summary.receivables,
    refunded: summary.refunded,
    expenseRows: summary.expenseRows.map((row) => ({
      spentAt: row.spentAt,
      description: row.description,
      amount: Number(row.amount),
      category: row.category,
    })),
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename=raport-financiar.pdf" },
  });
}
