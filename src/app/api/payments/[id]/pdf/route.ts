import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { methodLabel } from "@/lib/finance";
import { renderPaymentPdf } from "@/lib/finance-pdf";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorize("invoices", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const payment = await prisma.payment.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { clinic: true, actor: true, invoice: { include: { client: true } } },
  });
  if (!payment) return NextResponse.json({ error: "Mandati nuk u gjet." }, { status: 404 });
  const pdf = await renderPaymentPdf({
    clinic: payment.clinic,
    number: payment.number,
    invoiceNumber: payment.invoice.number,
    client: payment.invoice.client.fullName,
    method: methodLabel[payment.method],
    amount: Number(payment.amount),
    paidAt: payment.paidAt,
    actor: payment.actor.fullName,
    note: payment.note,
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename=${payment.number}.pdf` },
  });
}
