import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { invoiceTotal } from "@/lib/queries";
import { renderEstimatePdf } from "@/lib/finance-pdf";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorize("invoices", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const estimate = await prisma.estimate.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { clinic: true, client: true, patient: true, lines: true },
  });
  if (!estimate) return NextResponse.json({ error: "Preventivi nuk u gjet." }, { status: 404 });
  const lines = estimate.lines.map((line) => ({
    description: line.description,
    quantity: Number(line.quantity),
    unitPrice: Number(line.unitPrice),
    taxRate: Number(line.taxRate),
  }));
  const pdf = await renderEstimatePdf({
    clinic: estimate.clinic,
    number: estimate.number,
    client: estimate.client.fullName,
    patient: estimate.patient?.name,
    validUntil: estimate.validUntil,
    notes: estimate.notes,
    discountAmount: Number(estimate.discountAmount),
    lines,
    total: invoiceTotal(lines, estimate.discountAmount),
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename=${estimate.number}.pdf` },
  });
}
