"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlbanianDateField } from "@/components/albanian-date-field";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

async function send(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}

const methods = [
  ["CASH", "Cash"],
  ["CARD", "Kartë"],
  ["TRANSFER", "Transfertë bankare"],
  ["OTHER", "Të tjera"],
] as const;

export function ServiceForm() {
  const router = useRouter();
  return (
    <form className="grid gap-2 md:grid-cols-3" onSubmit={async (event) => {
      event.preventDefault();
      const formEl = event.currentTarget;
      const form = new FormData(formEl);
      const result = await send("/api/services", {
        name: form.get("name"),
        category: form.get("category"),
        durationMin: Number(form.get("durationMin") || 30),
        priceAll: Number(form.get("priceAll")),
        taxRate: Number(form.get("taxRate") || 0),
      });
      if (!result.ok) return toast.error(result.data.error ?? "Shërbimi nuk u ruajt.");
      toast.success("Shërbimi u shtua në katalog.");
      formEl.reset();
      router.refresh();
    }}>
      <Input name="name" required placeholder="Shërbimi" />
      <Input name="category" defaultValue="Klinikë" />
      <Input name="durationMin" type="number" defaultValue={30} />
      <Input name="priceAll" type="number" required placeholder="Çmimi ALL" />
      <Input name="taxRate" type="number" defaultValue={0} placeholder="TVSH %" />
      <Button type="submit">Shto shërbimin</Button>
    </form>
  );
}

export function PackageForm({ services }: { services: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form className="grid gap-2 md:grid-cols-2" onSubmit={async (event) => {
      event.preventDefault();
      const formEl = event.currentTarget;
      const form = new FormData(formEl);
      const serviceIds = form.getAll("serviceIds").map(String);
      const result = await send("/api/packages", {
        name: form.get("name"),
        kind: form.get("kind"),
        priceAll: Number(form.get("priceAll")),
        taxRate: Number(form.get("taxRate") || 0),
        serviceIds,
      });
      if (!result.ok) return toast.error(result.data.error ?? "Paketa nuk u ruajt.");
      toast.success("Paketa u ruajt.");
      formEl.reset();
      router.refresh();
    }}>
      <Input name="name" required placeholder="Emri i paketës" />
      <select name="kind" className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
        <option value="ANNUAL_CHECK">Paketa kontrolli vjetor</option>
        <option value="VACCINATION">Paketa vaksinimi</option>
        <option value="PERIODIC">Paketa kujdesi periodik</option>
        <option value="CUSTOM">Paketë e personalizuar</option>
      </select>
      <Input name="priceAll" type="number" required placeholder="Çmimi i paketës" />
      <Input name="taxRate" type="number" defaultValue={0} />
      <select name="serviceIds" multiple className="min-h-24 rounded-lg border bg-background px-3 text-sm md:col-span-2">
        {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
      </select>
      <Button type="submit" className="md:col-span-2">Ruaj paketën</Button>
    </form>
  );
}

export function EstimateForm({
  clients,
  services,
}: {
  clients: Array<{ id: string; fullName: string }>;
  services: Array<{ id: string; name: string; priceAll: number; taxRate: number }>;
}) {
  const router = useRouter();
  return (
    <form className="grid gap-2 md:grid-cols-2" onSubmit={async (event) => {
      event.preventDefault();
      const formEl = event.currentTarget;
      const form = new FormData(formEl);
      const service = services.find((item) => item.id === form.get("serviceId"));
      const result = await send("/api/estimates", {
        clientId: form.get("clientId"),
        validUntil: form.get("validUntil"),
        notes: form.get("notes"),
        lines: [{
          serviceId: service?.id,
          description: service?.name ?? String(form.get("description") || ""),
          quantity: Number(form.get("quantity") || 1),
          unitPrice: service?.priceAll ?? Number(form.get("unitPrice") || 0),
          taxRate: service?.taxRate ?? 0,
        }],
      });
      if (!result.ok) return toast.error(result.data.error ?? "Preventivi nuk u ruajt.");
      toast.success(`Preventivi ${result.data.estimate.number} u krijua.`);
      formEl.reset();
      router.refresh();
    }}>
      <select name="clientId" required className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
        {clients.map((client) => <option key={client.id} value={client.id}>{client.fullName}</option>)}
      </select>
      <select name="serviceId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
        {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
      </select>
      <Input name="quantity" type="number" defaultValue={1} />
      <AlbanianDateField name="validUntil" required />
      <Input name="notes" placeholder="Shënim për trajtimin ose ndërhyrjen" className="md:col-span-2" />
      <Button type="submit" className="md:col-span-2">Krijo preventivin</Button>
    </form>
  );
}

export function EstimateActions({ id }: { id: string }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap gap-2">
      <a className="inline-flex h-8 items-center rounded-lg border px-3 text-sm" href={`/api/estimates/${id}/pdf`}>PDF</a>
      <Button size="sm" variant="outline" onClick={async () => {
        const result = await send(`/api/estimates/${id}/convert`, {});
        if (!result.ok) return toast.error(result.data.error ?? "Preventivi nuk u kthye në faturë.");
        toast.success(`Skica ${result.data.invoice.number} u krijua.`);
        router.refresh();
      }}>Kthe në draft fature</Button>
    </div>
  );
}

export function ExpenseForm({ suppliers }: { suppliers: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form className="grid gap-2 md:grid-cols-3" onSubmit={async (event) => {
      event.preventDefault();
      const formEl = event.currentTarget;
      const form = new FormData(formEl);
      const result = await send("/api/expenses", {
        supplierId: form.get("supplierId") || undefined,
        category: form.get("category"),
        description: form.get("description"),
        amount: Number(form.get("amount")),
        method: form.get("method"),
      });
      if (!result.ok) return toast.error(result.data.error ?? "Shpenzimi nuk u ruajt.");
      toast.success("Shpenzimi u regjistrua.");
      formEl.reset();
      router.refresh();
    }}>
      <Input name="category" required placeholder="Kategoria" />
      <Input name="description" required placeholder="Përshkrimi" />
      <Input name="amount" type="number" required placeholder="Shuma" />
      <select name="supplierId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
        <option value="">Pa furnitor</option>
        {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
      </select>
      <select name="method" className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
        {methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <Button type="submit">Regjistro shpenzimin</Button>
    </form>
  );
}

export function SupplierFinanceForm() {
  const router = useRouter();
  return (
    <form className="grid gap-2 md:grid-cols-3" onSubmit={async (event) => {
      event.preventDefault();
      const formEl = event.currentTarget;
      const form = new FormData(formEl);
      const result = await send("/api/suppliers", { name: form.get("name"), phone: form.get("phone") });
      if (!result.ok) return toast.error(result.data.error ?? "Furnitori nuk u ruajt.");
      formEl.reset();
      router.refresh();
    }}>
      <Input name="name" required placeholder="Furnitori" />
      <Input name="phone" placeholder="Telefoni" />
      <Button type="submit">Shto furnitor</Button>
    </form>
  );
}

export function CashOpenForm({ branches }: { branches: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const result = await send("/api/cash", { branchId: form.get("branchId"), openingFloat: Number(form.get("openingFloat") || 0) });
      if (!result.ok) return toast.error(result.data.error ?? "Kasa nuk u hap.");
      toast.success("Kasa u hap.");
      router.refresh();
    }}>
      <select name="branchId" className="h-9 rounded-lg border bg-background px-3 text-sm">
        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select>
      <Input name="openingFloat" type="number" defaultValue={0} className="w-36" />
      <Button type="submit">Hap kasën</Button>
    </form>
  );
}

export function CashCloseForm({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const result = await send(`/api/cash/${sessionId}/close`, { countedCash: Number(form.get("countedCash")) });
      if (!result.ok) return toast.error(result.data.error ?? "Kasa nuk u mbyll.");
      toast.success("Kasa u mbyll dhe raporti ditor u ruajt.");
      router.refresh();
    }}>
      <Input name="countedCash" type="number" required placeholder="Cash i numëruar" className="w-40" />
      <Button type="submit">Mbyll kasën</Button>
    </form>
  );
}

export function InvoiceMoneyForms({ invoiceId, remaining, paid, canApprove, canIssue, draft }: { invoiceId: string; remaining: number; paid: number; canApprove: boolean; canIssue: boolean; draft: boolean }) {
  const router = useRouter();
  return (
    <div className="space-y-3">
      {draft && canIssue && (
        <Button onClick={async () => {
          const result = await send(`/api/invoices/${invoiceId}/issue`, {});
          if (!result.ok) return toast.error(result.data.error ?? "Skica nuk u lëshua.");
          toast.success("Fatura e brendshme u lëshua.");
          router.refresh();
        }}>Lësho faturën e brendshme</Button>
      )}
      {canApprove && !draft && remaining > 0 && (
        <form className="grid gap-2 md:grid-cols-3" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await send(`/api/invoices/${invoiceId}/pay`, {
            amount: Number(form.get("amount")),
            method: form.get("method"),
            note: form.get("note"),
          });
          if (!result.ok) return toast.error(result.data.error ?? "Pagesa nuk u regjistrua.");
          toast.success(`Mandati ${result.data.payment.number} u ruajt.`);
          router.refresh();
        }}>
          <div className="space-y-1"><Label htmlFor="payAmount">Shuma (ALL)</Label><Input id="payAmount" name="amount" type="number" step="0.01" defaultValue={remaining} /></div>
          <div className="space-y-1">
            <Label htmlFor="payMethod">Mënyra e pagesës</Label>
            <select id="payMethod" name="method" className="h-10 w-full rounded-lg border bg-background px-3 text-sm">
              {methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="space-y-1"><Label htmlFor="payNote">Shënim</Label><Input id="payNote" name="note" placeholder="Opsionale" /></div>
          <Button type="submit">Regjistro pagesën</Button>
        </form>
      )}
      {canApprove && paid === 0 && <DiscountDialog invoiceId={invoiceId} />}
      {canApprove && paid > 0 && <RefundDialog invoiceId={invoiceId} />}
    </div>
  );
}

function DiscountDialog({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>Mirato zbritje</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Zbritje e faturës</DialogTitle>
            <DialogDescription>Zbritja ndryshon shumën e dokumentit të brendshëm. Konfirmo para se të ruhet.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await send(`/api/invoices/${invoiceId}/discount`, {
              discountAmount: Number(form.get("discountAmount")),
              reason: form.get("reason"),
            });
            if (!result.ok) return toast.error(result.data.error ?? "Zbritja nuk u miratua.");
            toast.success("Zbritja u miratua.");
            setOpen(false);
            router.refresh();
          }}>
            <div className="space-y-1"><Label htmlFor="discountAmount">Zbritja (ALL)</Label><Input id="discountAmount" name="discountAmount" type="number" required /></div>
            <div className="space-y-1"><Label htmlFor="discountReason">Arsyeja</Label><Input id="discountReason" name="reason" required /></div>
            <Button type="submit">Konfirmo zbritjen</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function RefundDialog({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>Rimburso</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rimbursim</DialogTitle>
            <DialogDescription>Rimbursimi regjistrohet vetëm pasi e konfirmon. Dokumenti mbetet i brendshëm derisa të fiskalizohet.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await send(`/api/invoices/${invoiceId}/refund`, {
              amount: Number(form.get("amount")),
              method: form.get("method"),
              reason: form.get("reason"),
            });
            if (!result.ok) return toast.error(result.data.error ?? "Rimbursimi nuk u krye.");
            toast.success("Rimbursimi u regjistrua.");
            setOpen(false);
            router.refresh();
          }}>
            <div className="space-y-1"><Label htmlFor="refundAmount">Shuma (ALL)</Label><Input id="refundAmount" name="amount" type="number" required /></div>
            <div className="space-y-1">
              <Label htmlFor="refundMethod">Mënyra</Label>
              <select id="refundMethod" name="method" className="h-10 w-full rounded-lg border bg-background px-3 text-sm">
                {methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label htmlFor="refundReason">Arsyeja</Label><Input id="refundReason" name="reason" required /></div>
            <Button type="submit">Konfirmo rimbursimin</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
