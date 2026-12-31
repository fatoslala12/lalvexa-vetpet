"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function InvoiceActions({
  canExport,
  canApprove,
  payable,
}: {
  canExport: boolean;
  canApprove: boolean;
  payable: { id: string; number: string }[];
}) {
  const router = useRouter();

  async function pay(id: string) {
    const response = await fetch(`/api/invoices/${id}/pay`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Pagesa nuk u miratua.");
      return;
    }
    toast.success("Fatura u shënua si e paguar.");
    router.refresh();
  }

  if (!canExport && !canApprove) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {canExport && (
        <a href="/api/invoices/export" className="inline-flex h-8 items-center rounded-lg border px-3 text-sm">
          Eksporto CSV
        </a>
      )}
      {canApprove && payable.slice(0, 3).map((invoice) => (
        <Button key={invoice.id} size="sm" variant="outline" onClick={() => pay(invoice.id)}>
          Mirato {invoice.number}
        </Button>
      ))}
    </div>
  );
}
