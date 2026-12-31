"use client";

import Link from "next/link";
import { DataTable } from "@/components/data-table";

type Row = {
  id: string;
  number: string;
  client: string;
  patient: string;
  date: string;
  total: string;
  paid: string;
  remaining: string;
  payment: string;
  fiscal: string;
};

export function InvoiceTable({ rows }: { rows: Row[] }) {
  return (
    <DataTable
      rows={rows}
      exportName="faturat"
      empty="Nuk ka fatura."
      searchPlaceholder="Kërko faturë, klient ose kafshë"
      columns={[
        { key: "number", label: "Numri", value: (row) => row.number, render: (row) => <Link className="font-medium text-primary" href={`/faturat/${row.id}`}>{row.number}</Link> },
        { key: "client", label: "Klienti", value: (row) => row.client },
        { key: "patient", label: "Kafsha", value: (row) => row.patient },
        { key: "date", label: "Data", value: (row) => row.date },
        { key: "total", label: "Totali", value: (row) => row.total },
        { key: "paid", label: "E arkëtuar", value: (row) => row.paid },
        { key: "remaining", label: "E mbetur", value: (row) => row.remaining },
        { key: "payment", label: "Pagesa", value: (row) => row.payment },
        { key: "fiscal", label: "Fiskalizimi", value: (row) => row.fiscal },
        { key: "actions", label: "Veprimet", value: () => "Hap", render: (row) => <Link className="text-primary" href={`/faturat/${row.id}`}>Hap</Link> },
      ]}
    />
  );
}
