import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDate, formatMoney } from "@/lib/format";
import { invoiceBalance, methodLabel, packageKindLabel } from "@/lib/finance";
import { fiscalLabel, INTERNAL_DOCUMENT_NOTICE } from "@/lib/fiscalization";
import { invoiceStatusLabel } from "@/lib/labels";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { InvoiceTable } from "@/components/invoice-table";
import { ActionDialog } from "@/components/action-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CashCloseForm,
  CashOpenForm,
  EstimateActions,
  EstimateForm,
  ExpenseForm,
  PackageForm,
  ServiceForm,
  SupplierFinanceForm,
} from "@/components/finance-actions";

const tabs = [
  { id: "permbledhje", label: "Përmbledhje" },
  { id: "faturat", label: "Faturat" },
  { id: "pagesat", label: "Pagesat" },
  { id: "detyrimet", label: "Detyrimet" },
  { id: "preventivat", label: "Preventivat" },
  { id: "sherbimet", label: "Shërbimet dhe çmimet" },
  { id: "paketat", label: "Paketat" },
  { id: "shpenzimet", label: "Shpenzimet" },
  { id: "arka", label: "Arka" },
];

async function FinanceBody({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireAccess("invoices", "VIEW");
  if (!user) return <Denied />;
  const params = await searchParams;
  const tab = tabs.some((item) => item.id === params.tab) ? params.tab! : "permbledhje";
  const canWrite = userCan(user, "invoices", "CREATE") || userCan(user, "invoices", "UPDATE");
  const canApprove = userCan(user, "invoices", "APPROVE");
  const [invoices, services, packages, estimates, clients, suppliers, expenses, sessions, branches, payments] = await Promise.all([
    prisma.invoice.findMany({ where: { clinicId: user.clinicId }, include: { client: true, patient: true, items: true }, orderBy: { issuedAt: "desc" }, take: 80 }),
    prisma.clinicService.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.servicePackage.findMany({ where: { clinicId: user.clinicId, active: true }, include: { lines: { include: { service: true } } }, orderBy: { name: "asc" } }),
    prisma.estimate.findMany({ where: { clinicId: user.clinicId }, include: { client: true, lines: true }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.client.findMany({ where: { clinicId: user.clinicId }, orderBy: { fullName: "asc" }, take: 40 }),
    prisma.supplier.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.expense.findMany({ where: { clinicId: user.clinicId }, include: { supplier: true }, orderBy: { spentAt: "desc" }, take: 20 }),
    prisma.cashSession.findMany({ where: { clinicId: user.clinicId }, include: { branch: true }, orderBy: { openedAt: "desc" }, take: 8 }),
    prisma.branch.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { createdAt: "asc" } }),
    prisma.payment.findMany({ where: { clinicId: user.clinicId }, include: { invoice: true }, orderBy: { paidAt: "desc" }, take: 20 }),
  ]);
  const openCash = sessions.find((session) => session.status === "OPEN");
  const receivables = invoices.filter((invoice) => invoice.status === "ISSUED" || invoice.status === "OVERDUE");
  const collected = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const unpaid = receivables.reduce((sum, invoice) => sum + invoiceBalance(invoice).remaining, 0);

  const rows = invoices.map((invoice) => {
    const balance = invoiceBalance(invoice);
    return {
      id: invoice.id,
      number: invoice.number,
      client: invoice.client.fullName,
      patient: invoice.patient?.name ?? "—",
      date: formatDate(invoice.issuedAt),
      total: formatMoney(balance.total),
      paid: formatMoney(balance.paid),
      remaining: formatMoney(balance.remaining),
      payment: invoiceStatusLabel[invoice.status],
      fiscal: fiscalLabel(invoice.fiscalState, invoice.fiscalNumber),
    };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="page-title">Financat</h1>
          <p className="text-sm text-muted-foreground">{INTERNAL_DOCUMENT_NOTICE}</p>
        </div>
        {userCan(user, "invoices", "EXPORT") && <a className="text-sm text-primary" href="/api/invoices/export">Eksporto CSV</a>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Faturat", String(invoices.length)],
          ["Të arkëtuara së fundmi", formatMoney(collected)],
          ["Detyrimet", formatMoney(unpaid)],
          ["Arka", openCash ? "E hapur" : "E mbyllur"],
        ].map(([label, value]) => (
          <div key={label} className="surface-card p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="kpi-value mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <WorkspaceTabs base="/faturat" current={tab} tabs={tabs} />

      {tab === "permbledhje" && (
        <div className="space-y-3">
          <div className="grid gap-3 lg:grid-cols-2">
            <section className="surface-card p-3">
              <h2 className="section-title">Detyrimet e hapura</h2>
              <div className="mt-2 space-y-1 text-sm">
                {receivables.length === 0 && <p className="text-muted-foreground">Nuk ka detyrime të hapura.</p>}
                {receivables.slice(0, 8).map((invoice) => (
                  <p key={invoice.id}>{invoice.number} · {invoice.client.fullName} · mbetur {formatMoney(invoiceBalance(invoice).remaining)}</p>
                ))}
              </div>
            </section>
            <section className="surface-card p-3">
              <h2 className="section-title">Pagesat e fundit</h2>
              <div className="mt-2 space-y-1 text-sm">
                {payments.slice(0, 8).map((payment) => (
                  <p key={payment.id}>{payment.number} · {payment.invoice.number} · {formatMoney(Number(payment.amount))}</p>
                ))}
              </div>
            </section>
          </div>
          <InvoiceTable rows={rows} />
        </div>
      )}

      {tab === "faturat" && <InvoiceTable rows={rows} />}

      {tab === "pagesat" && (
        <section className="surface-card space-y-2 p-4 text-sm">
          {payments.length === 0 && <p className="text-muted-foreground">Nuk ka pagesa të regjistruara.</p>}
          {payments.map((payment) => (
            <p key={payment.id}>{payment.number} · {payment.invoice.number} · {formatMoney(Number(payment.amount))} · {methodLabel[payment.method]} · <a className="text-primary" href={`/api/payments/${payment.id}/pdf`}>PDF</a></p>
          ))}
        </section>
      )}

      {tab === "detyrimet" && <InvoiceTable rows={rows.filter((row) => row.payment === invoiceStatusLabel.ISSUED || row.payment === invoiceStatusLabel.OVERDUE)} />}

      {tab === "preventivat" && (
        <div className="space-y-3">
          {canWrite && (
            <ActionDialog label="Preventiv i ri" title="Krijo preventiv">
              <EstimateForm
                clients={clients.map((client) => ({ id: client.id, fullName: client.fullName }))}
                services={services.map((service) => ({ id: service.id, name: service.name, priceAll: Number(service.priceAll), taxRate: Number(service.taxRate) }))}
              />
            </ActionDialog>
          )}
          <section className="surface-card space-y-2 p-4 text-sm">
            {estimates.map((estimate) => (
              <div key={estimate.id} className="flex flex-wrap items-center justify-between gap-2">
                <p>{estimate.number} · {estimate.client.fullName} · {estimate.status === "CONVERTED" ? "I kthyer në faturë" : "Preventiv"} · deri {formatDate(estimate.validUntil)}</p>
                <EstimateActions id={estimate.id} />
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "sherbimet" && (
        <div className="space-y-3">
          {canWrite && <ActionDialog label="Shërbim i ri" title="Regjistro shërbim"><ServiceForm /></ActionDialog>}
          <section className="surface-card space-y-1 p-4 text-sm">
            {services.map((service) => <p key={service.id}>{service.name} · {service.category} · {formatMoney(Number(service.priceAll))} · TVSH {service.taxRate.toString()}%</p>)}
          </section>
        </div>
      )}

      {tab === "paketat" && (
        <div className="space-y-3">
          {canWrite && <ActionDialog label="Paketë e re" title="Regjistro paketë"><PackageForm services={services.map((service) => ({ id: service.id, name: service.name }))} /></ActionDialog>}
          <section className="surface-card space-y-1 p-4 text-sm">
            {packages.map((item) => <p key={item.id}>{item.name} · {packageKindLabel[item.kind]} · {formatMoney(Number(item.priceAll))} · {item.lines.map((line) => line.service.name).join(", ")}</p>)}
          </section>
        </div>
      )}

      {tab === "shpenzimet" && (
        <div className="space-y-3">
          {canWrite && (
            <div className="flex flex-wrap gap-2">
              <ActionDialog label="Furnitor" title="Furnitor financiar"><SupplierFinanceForm /></ActionDialog>
              <ActionDialog label="Shpenzim i ri" title="Regjistro shpenzim"><ExpenseForm suppliers={suppliers.map((supplier) => ({ id: supplier.id, name: supplier.name }))} /></ActionDialog>
            </div>
          )}
          <section className="surface-card space-y-1 p-4 text-sm">
            {expenses.map((expense) => (
              <p key={expense.id}>{formatDate(expense.spentAt)} · {expense.category} · {expense.description} · {formatMoney(Number(expense.amount))} · {methodLabel[expense.method]} · {expense.supplier?.name ?? "Pa furnitor"}</p>
            ))}
          </section>
        </div>
      )}

      {tab === "arka" && (
        <section className="surface-card space-y-3 p-4 text-sm">
          {canApprove && !openCash && <CashOpenForm branches={branches.map((branch) => ({ id: branch.id, name: branch.name }))} />}
          {openCash && <p>E hapur te {openCash.branch.name} · gjendja fillestare {formatMoney(Number(openCash.openingFloat))}</p>}
          {canApprove && openCash && <CashCloseForm sessionId={openCash.id} />}
          {sessions.map((session) => (
            <p key={session.id}>
              {session.branch.name} · {session.status === "OPEN" ? "E hapur" : "E mbyllur"} · {formatDate(session.openedAt)}
              {session.difference != null ? ` · diferenca ${formatMoney(Number(session.difference))}` : ""}
              {" · "}<a className="text-primary" href={`/api/cash/${session.id}/pdf`}>Raporti ditor</a>
            </p>
          ))}
        </section>
      )}
    </div>
  );
}

export default function InvoicesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><FinanceBody searchParams={searchParams} /></Suspense>;
}
