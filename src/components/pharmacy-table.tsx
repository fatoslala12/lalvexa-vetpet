"use client";

import Link from "next/link";
import { DataTable } from "@/components/data-table";

type Row = {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  branch: string;
  supplier: string;
  stock: string;
  price: string;
  expiry: string;
  status: string;
};

export function PharmacyTable({ rows }: { rows: Row[] }) {
  return (
    <DataTable
      rows={rows}
      exportName="produktet"
      empty="Nuk ka produkte që përputhen me kërkimin."
      searchPlaceholder="Kërko produkt, SKU ose barkod"
      columns={[
        { key: "name", label: "Produkti", value: (row) => row.name, render: (row) => <Link className="font-medium text-primary" href={`/farmacia/${row.id}`}>{row.name}</Link> },
        { key: "sku", label: "SKU", value: (row) => row.sku },
        { key: "barcode", label: "Barkodi", value: (row) => row.barcode },
        { key: "category", label: "Kategoria", value: (row) => row.category },
        { key: "branch", label: "Dega", value: (row) => row.branch },
        { key: "supplier", label: "Furnitori", value: (row) => row.supplier },
        { key: "stock", label: "Stoku", value: (row) => row.stock },
        { key: "price", label: "Çmimi i shitjes", value: (row) => row.price },
        { key: "expiry", label: "Skadenca më e afërt", value: (row) => row.expiry },
        { key: "status", label: "Statusi", value: (row) => row.status },
        { key: "actions", label: "Veprimet", value: () => "Hap", render: (row) => <Link className="text-primary" href={`/farmacia/${row.id}`}>Hap</Link> },
      ]}
    />
  );
}
