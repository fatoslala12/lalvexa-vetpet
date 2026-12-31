import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { invoiceBalance } from "@/lib/finance";
import { renderInvoicePdf } from "@/lib/finance-pdf";
import { invoiceStatusLabel } from "@/lib/labels";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorize("invoices", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({
    where: {
      id,
      clinicId: auth.user.clinicId,
      ...(auth.user.role === "PET_OWNER" ? { clientId: auth.user.clientId ?? "__none__" } : {}),
    },
    include: { client: true, patient: true, items: true, clinic: true },
  });
  if (!invoice) return NextResponse.json({ error: "Fatura nuk u gjet." }, { status: 404 });
  const balance = invoiceBalance(invoice);
  const pdf = await renderInvoicePdf({
    clinic: invoice.clinic,
    number: invoice.number,
    client: invoice.client.fullName,
    patient: invoice.patient?.name,
    issuedAt: invoice.issuedAt,
    status: invoiceStatusLabel[invoice.status],
    fiscalState: invoice.fiscalState,
    fiscalNumber: invoice.fiscalNumber,
    discountAmount: Number(invoice.discountAmount),
    paidAmount: balance.paid,
    total: balance.total,
    items: invoice.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      taxRate: Number(item.taxRate),
    })),
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename=${invoice.number}.pdf` },
  });
}
