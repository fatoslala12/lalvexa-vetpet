import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { invoiceBalance, methodLabel } from "@/lib/finance";
import { fiscalLabel, INTERNAL_DOCUMENT_NOTICE } from "@/lib/fiscalization";
import { invoiceStatusLabel } from "@/lib/labels";
import { InvoiceMoneyForms } from "@/components/finance-actions";
import { Skeleton } from "@/components/ui/skeleton";

async function InvoiceDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("invoices", "VIEW");
  if (!user) return <Denied />;
  const { id } = await params;
  const invoice = await prisma.invoice.findFirst({
    where: { id, clinicId: user.clinicId },
    include: { client: true, patient: true, items: true, payments: true, refunds: true, clinic: true },
  });
  if (!invoice) notFound();
  const balance = invoiceBalance(invoice);
  const subtotal = invoice.items.reduce((sum, item) => sum + item.quantity * Number(item.unitPrice), 0);
  const tax = Number(invoice.taxTotal) || invoice.items.reduce((sum, item) => sum + item.quantity * Number(item.unitPrice) * (Number(item.taxRate) / 100), 0);

  return (
    <div className="space-y-5">
      <Link href="/faturat?tab=faturat" className="text-sm text-primary">Kthehu te financat</Link>
      <div className="surface-card p-5">
        <p className="text-sm text-muted-foreground">{INTERNAL_DOCUMENT_NOTICE}</p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Dokument i brendshëm {invoice.number}</h1>
            <p className="text-sm">{invoiceStatusLabel[invoice.status]} · {fiscalLabel(invoice.fiscalState, invoice.fiscalNumber)}</p>
          </div>
          <a className="text-sm text-primary" href={`/api/invoices/${invoice.id}/pdf`}>Shkarko PDF</a>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="text-sm">
            <p className="font-medium">{invoice.clinic.name}</p>
            <p className="text-muted-foreground">{invoice.clinic.address}, {invoice.clinic.city}</p>
            <p className="text-muted-foreground">{invoice.clinic.phone} · {invoice.clinic.email}</p>
            {invoice.clinic.nipt && <p className="text-muted-foreground">NIPT {invoice.clinic.nipt}</p>}
          </div>
          <div className="text-sm">
            <p className="font-medium">{invoice.client.fullName}</p>
            <p className="text-muted-foreground">{invoice.patient?.name ?? "Pa kafshë"}</p>
            <p className="text-muted-foreground">Lëshuar {formatDate(invoice.issuedAt)} · afati {formatDate(invoice.dueAt)}</p>
          </div>
        </div>
      </div>

      <section className="surface-card overflow-auto p-4">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr><th className="py-2">Artikulli</th><th>Sasia</th><th>Çmimi</th><th>TVSH</th></tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => (
              <tr key={item.id} className="border-t">
                <td className="py-2">{item.description}</td>
                <td>{item.quantity}</td>
                <td>{formatMoney(Number(item.unitPrice))}</td>
                <td>{item.taxRate.toString()}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 space-y-1 text-sm">
          <p>Nëntotali: {formatMoney(subtotal)}</p>
          <p>Zbritjet: {formatMoney(Number(invoice.discountAmount))}</p>
          <p>TVSH: {formatMoney(tax)}</p>
          <p className="font-medium">Totali: {formatMoney(balance.total)}</p>
          <p>E arkëtuar: {formatMoney(balance.paid)} · E mbetur: {formatMoney(balance.remaining)}</p>
        </div>
      </section>

      <InvoiceMoneyForms
        invoiceId={invoice.id}
        remaining={balance.remaining}
        paid={balance.paid}
        canApprove={userCan(user, "invoices", "APPROVE")}
        canIssue={userCan(user, "invoices", "UPDATE")}
        draft={invoice.status === "DRAFT"}
      />

      <section className="surface-card p-4">
        <h2 className="section-title">Historiku i pagesave</h2>
        <div className="mt-3 space-y-2 text-sm">
          {invoice.payments.length === 0 && invoice.refunds.length === 0 && <p className="text-muted-foreground">Nuk ka pagesa ende.</p>}
          {invoice.payments.map((payment) => (
            <p key={payment.id}>{formatDateTime(payment.paidAt)} · {payment.number} · {formatMoney(Number(payment.amount))} · {methodLabel[payment.method]} · <a className="text-primary" href={`/api/payments/${payment.id}/pdf`}>Mandati</a></p>
          ))}
          {invoice.refunds.map((refund) => (
            <p key={refund.id}>{formatDateTime(refund.createdAt)} · rimbursim {formatMoney(Number(refund.amount))} · {refund.reason}</p>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><InvoiceDetail params={params} /></Suspense>;
}
