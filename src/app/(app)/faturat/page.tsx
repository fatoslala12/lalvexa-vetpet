import { Suspense } from "react";
import Link from "next/link";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDate, formatMoney } from "@/lib/format";
import { invoiceBalance, methodLabel, packageKindLabel } from "@/lib/finance";
import { fiscalLabel, INTERNAL_DOCUMENT_NOTICE } from "@/lib/fiscalization";
import { InvoiceBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

async function FinanceBody() {
  const user = await requireAccess("invoices", "VIEW");
  if (!user) return <Denied />;
  const canWrite = userCan(user, "invoices", "CREATE") || userCan(user, "invoices", "UPDATE");
  const canApprove = userCan(user, "invoices", "APPROVE");
  const [invoices, services, packages, estimates, clients, suppliers, expenses, sessions, branches, payments] = await Promise.all([
    prisma.invoice.findMany({ where: { clinicId: user.clinicId }, include: { client: true, patient: true, items: true }, orderBy: { issuedAt: "desc" }, take: 40 }),
    prisma.clinicService.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.servicePackage.findMany({ where: { clinicId: user.clinicId, active: true }, include: { lines: { include: { service: true } } }, orderBy: { name: "asc" } }),
    prisma.estimate.findMany({ where: { clinicId: user.clinicId }, include: { client: true, lines: true }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.client.findMany({ where: { clinicId: user.clinicId }, orderBy: { fullName: "asc" }, take: 40 }),
    prisma.supplier.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.expense.findMany({ where: { clinicId: user.clinicId }, include: { supplier: true }, orderBy: { spentAt: "desc" }, take: 12 }),
    prisma.cashSession.findMany({ where: { clinicId: user.clinicId }, include: { branch: true }, orderBy: { openedAt: "desc" }, take: 8 }),
    prisma.branch.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { createdAt: "asc" } }),
    prisma.payment.findMany({ where: { clinicId: user.clinicId }, include: { invoice: true }, orderBy: { paidAt: "desc" }, take: 8 }),
  ]);
  const openCash = sessions.find((session) => session.status === "OPEN");
  const receivables = await prisma.invoice.findMany({
    where: { clinicId: user.clinicId, status: { in: ["ISSUED", "OVERDUE"] } },
    include: { client: true, items: true },
    orderBy: { dueAt: "asc" },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Financat</h1>
        <p className="text-sm text-muted-foreground">{INTERNAL_DOCUMENT_NOTICE}</p>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Faturat e brendshme</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {userCan(user, "invoices", "EXPORT") && <a className="text-primary" href="/api/invoices/export">Eksporto CSV</a>}
          {invoices.length === 0 && <p className="text-muted-foreground">Nuk ka fatura.</p>}
          {invoices.map((invoice) => {
            const balance = invoiceBalance(invoice);
            return (
              <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2">
                <p>
                  <Link className="font-medium text-primary" href={`/faturat/${invoice.id}`}>{invoice.number}</Link>
                  {" · "}{invoice.client.fullName} · {formatDate(invoice.issuedAt)} · {formatMoney(balance.total)}
                  {balance.paid > 0 && balance.remaining > 0 ? ` · pjesërisht ${formatMoney(balance.paid)}` : ""}
                  {" · "}{fiscalLabel(invoice.fiscalState, invoice.fiscalNumber)}
                </p>
                <InvoiceBadge status={invoice.status} />
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Detyrimet e papaguara</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {receivables.length === 0 && <p className="text-muted-foreground">Nuk ka detyrime të hapura.</p>}
          {receivables.map((invoice) => (
            <p key={invoice.id}>{invoice.number} · {invoice.client.fullName} · mbetur {formatMoney(invoiceBalance(invoice).remaining)}</p>
          ))}
        </CardContent>
      </Card>

      {canWrite && (
        <>
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle>Katalogu i shërbimeve dhe çmimeve</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <ServiceForm />
              {services.map((service) => (
                <p key={service.id} className="text-sm">{service.name} · {service.category} · {formatMoney(Number(service.priceAll))} · TVSH {service.taxRate.toString()}%</p>
              ))}
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle>Paketat e shërbimeve</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <PackageForm services={services.map((service) => ({ id: service.id, name: service.name }))} />
              {packages.map((item) => (
                <p key={item.id} className="text-sm">{item.name} · {packageKindLabel[item.kind]} · {formatMoney(Number(item.priceAll))} · {item.lines.map((line) => line.service.name).join(", ")}</p>
              ))}
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle>Preventivat</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <EstimateForm
                clients={clients.map((client) => ({ id: client.id, fullName: client.fullName }))}
                services={services.map((service) => ({ id: service.id, name: service.name, priceAll: Number(service.priceAll), taxRate: Number(service.taxRate) }))}
              />
              {estimates.map((estimate) => (
                <div key={estimate.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <p>{estimate.number} · {estimate.client.fullName} · {estimate.status === "CONVERTED" ? "I kthyer në faturë" : "Preventiv"} · deri {formatDate(estimate.validUntil)}</p>
                  <EstimateActions id={estimate.id} />
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle>Shpenzimet dhe furnitorët</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <SupplierFinanceForm />
              <ExpenseForm suppliers={suppliers.map((supplier) => ({ id: supplier.id, name: supplier.name }))} />
              {expenses.map((expense) => (
                <p key={expense.id} className="text-sm">{formatDate(expense.spentAt)} · {expense.category} · {expense.description} · {formatMoney(Number(expense.amount))} · {methodLabel[expense.method]} · {expense.supplier?.name ?? "Pa furnitor"}</p>
              ))}
            </CardContent>
          </Card>
        </>
      )}

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Arka</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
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
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Mandatet e pagesës</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {payments.length === 0 && <p className="text-muted-foreground">Nuk ka pagesa të regjistruara.</p>}
          {payments.map((payment) => (
            <p key={payment.id}>{payment.number} · {payment.invoice.number} · {formatMoney(Number(payment.amount))} · {methodLabel[payment.method]} · <a className="text-primary" href={`/api/payments/${payment.id}/pdf`}>PDF</a></p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function InvoicesPage() {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><FinanceBody /></Suspense>;
}
