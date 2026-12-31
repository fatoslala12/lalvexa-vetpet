import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatMoney } from "@/lib/format";
import { invoiceBalance, methodLabel } from "@/lib/finance";
import { fiscalLabel, INTERNAL_DOCUMENT_NOTICE } from "@/lib/fiscalization";
import { invoiceStatusLabel } from "@/lib/labels";
import { InvoiceMoneyForms } from "@/components/finance-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function InvoiceDetail({ id }: { id: string }) {
  const user = await requireAccess("invoices", "VIEW");
  if (!user) return <Denied />;
  const invoice = await prisma.invoice.findFirst({
    where: { id, clinicId: user.clinicId },
    include: { client: true, patient: true, items: true, payments: true, refunds: true },
  });
  if (!invoice) notFound();
  const balance = invoiceBalance(invoice);
  return (
    <div className="space-y-5">
      <Link href="/faturat" className="text-sm text-primary">Kthehu te financat</Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Faturë e brendshme {invoice.number}</h1>
        <p className="text-sm text-muted-foreground">{INTERNAL_DOCUMENT_NOTICE}</p>
        <p className="text-sm">{invoice.client.fullName} · {invoice.patient?.name ?? "Pa kafshë"} · {invoiceStatusLabel[invoice.status]} · {fiscalLabel(invoice.fiscalState, invoice.fiscalNumber)}</p>
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Zërat</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {invoice.items.map((item) => (
            <p key={item.id}>{item.description} · {item.quantity} × {formatMoney(Number(item.unitPrice))} · TVSH {item.taxRate.toString()}%</p>
          ))}
          <p>Zbritje: {formatMoney(Number(invoice.discountAmount))}</p>
          <p className="font-medium">Totali {formatMoney(balance.total)} · e arkëtuar {formatMoney(balance.paid)} · mbetur {formatMoney(balance.remaining)}</p>
          <a className="text-primary" href={`/api/invoices/${invoice.id}/pdf`}>Shkarko PDF</a>
        </CardContent>
      </Card>
      <InvoiceMoneyForms
        invoiceId={invoice.id}
        remaining={balance.remaining}
        paid={balance.paid}
        canApprove={userCan(user, "invoices", "APPROVE")}
        canIssue={userCan(user, "invoices", "UPDATE")}
        draft={invoice.status === "DRAFT"}
      />
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Pagesat dhe rimbursimet</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {invoice.payments.map((payment) => (
            <p key={payment.id}>{formatDateTime(payment.paidAt)} · {payment.number} · {formatMoney(Number(payment.amount))} · {methodLabel[payment.method]} · <a className="text-primary" href={`/api/payments/${payment.id}/pdf`}>Mandati</a></p>
          ))}
          {invoice.refunds.map((refund) => (
            <p key={refund.id}>{formatDateTime(refund.createdAt)} · rimbursim {formatMoney(Number(refund.amount))} · {refund.reason}</p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><InvoiceDetail id={id} /></Suspense>;
}
