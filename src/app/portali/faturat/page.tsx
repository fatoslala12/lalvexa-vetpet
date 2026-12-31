import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate, formatMoney } from "@/lib/format";
import { invoiceBalance } from "@/lib/finance";
import { invoiceStatusLabel } from "@/lib/labels";
import { INTERNAL_DOCUMENT_NOTICE } from "@/lib/fiscalization";
import { Skeleton } from "@/components/ui/skeleton";

async function Invoices() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const invoices = await prisma.invoice.findMany({
    where: { clinicId: user.clinicId, clientId: user.clientId, status: { not: "DRAFT" } },
    include: { items: true, patient: true },
    orderBy: { issuedAt: "desc" },
  });
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Faturat</h1>
      <p className="text-sm text-[#5d6b64]">{INTERNAL_DOCUMENT_NOTICE}</p>
      {invoices.length === 0 && <p className="text-sm text-[#5d6b64]">Nuk ka fatura.</p>}
      {invoices.map((invoice) => {
        const balance = invoiceBalance(invoice);
        return (
          <article key={invoice.id} className="rounded-[28px] bg-white p-4 shadow-sm">
            <p className="font-medium">{invoice.number} · {invoiceStatusLabel[invoice.status]}</p>
            <p className="text-sm text-[#5d6b64]">{invoice.patient?.name ?? "Pa kafshë"} · {formatDate(invoice.issuedAt)}</p>
            <p className="text-sm">Totali {formatMoney(balance.total)} · mbetur {formatMoney(balance.remaining)}</p>
            <a className="text-sm text-[#1f6b5c]" href={`/api/invoices/${invoice.id}/pdf`}>Shkarko PDF</a>
          </article>
        );
      })}
    </div>
  );
}

export default function InvoicesPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Invoices /></Suspense>;
}
