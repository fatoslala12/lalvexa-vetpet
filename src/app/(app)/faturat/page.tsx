import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { InvoiceActions } from "@/components/invoice-actions";
import { prisma } from "@/lib/prisma";
import { formatDate, formatMoney } from "@/lib/format";
import { invoiceTotal } from "@/lib/queries";
import { InvoiceBadge } from "@/components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

async function InvoicesBody() {
  const user = await requireAccess("invoices", "VIEW");
  if (!user) return <Denied />;
  const invoices = await prisma.invoice.findMany({
    where: { clinicId: user.clinicId },
    include: { client: true, patient: true, items: true },
    orderBy: { issuedAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Faturat</h1>
        <p className="text-sm text-muted-foreground">Shumat shfaqen në ALL</p>
        <InvoiceActions
          canExport={userCan(user, "invoices", "EXPORT")}
          canApprove={userCan(user, "invoices", "APPROVE")}
          payable={invoices.filter((invoice) => invoice.status === "ISSUED" || invoice.status === "OVERDUE").map((invoice) => ({ id: invoice.id, number: invoice.number }))}
        />
      </div>
      <Card className="border-0 shadow-sm">
        <CardContent className="pt-4">
          {invoices.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Nuk ka fatura për të shfaqur.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Numri</TableHead>
                  <TableHead>Klienti</TableHead>
                  <TableHead>Pacienti</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Statusi</TableHead>
                  <TableHead className="text-right">Shuma</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-medium">{invoice.number}</TableCell>
                    <TableCell>{invoice.client.fullName}</TableCell>
                    <TableCell>{invoice.patient?.name ?? "—"}</TableCell>
                    <TableCell>{formatDate(invoice.issuedAt)}</TableCell>
                    <TableCell><InvoiceBadge status={invoice.status} /></TableCell>
                    <TableCell className="text-right">{formatMoney(invoiceTotal(invoice.items))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <InvoicesBody />
    </Suspense>
  );
}
