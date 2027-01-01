"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlbanianDateField } from "@/components/albanian-date-field";

const categories = [
  ["MEDICINE", "Medikamente"],
  ["VACCINE", "Vaksina"],
  ["MEDICAL_SUPPLY", "Materiale mjekësore"],
  ["STATIONERY", "Kancelari"],
  ["PET_FOOD", "Ushqime për kafshë"],
  ["ACCESSORY", "Aksesorë"],
  ["HYGIENE", "Produkte higjienike"],
  ["OTHER", "Produkte të tjera"],
] as const;

async function send(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}

export function BarcodeScan({ onFound }: { onFound?: (item: { id: string; name: string; priceAll: string; petShop: boolean }) => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [hit, setHit] = useState("");
  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const response = await fetch(`/api/inventory?barcode=${encodeURIComponent(code.trim())}`);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          setHit("");
          toast.error(data.error ?? "Barkodi nuk u lexua.");
          return;
        }
        setHit(`${data.item.name} · ${data.item.sku} · ${data.item.quantity} ${data.item.unit}`);
        onFound?.(data.item);
        setCode("");
        router.refresh();
      }}
    >
      <Input
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="Skano barkodin dhe shtyp Enter"
        autoComplete="off"
        className="max-w-sm"
      />
      <Button type="submit" variant="outline">Lexo barkodin</Button>
      {hit && <p className="w-full text-sm">{hit}</p>}
    </form>
  );
}

export function ProductForm({ suppliers, branches }: { suppliers: Array<{ id: string; name: string }>; branches: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/inventory", {
          name: form.get("name"),
          sku: form.get("sku"),
          barcode: form.get("barcode") || undefined,
          category: form.get("category"),
          supplierId: form.get("supplierId") || undefined,
          unit: form.get("unit"),
          quantity: Number(form.get("quantity") || 0),
          purchasePrice: Number(form.get("purchasePrice") || 0),
          priceAll: Number(form.get("priceAll") || 0),
          taxRate: Number(form.get("taxRate") || 0),
          minStock: Number(form.get("minStock") || 0),
          lotNumber: form.get("lotNumber") || undefined,
          expiresAt: form.get("expiresAt") || undefined,
          branchId: form.get("branchId") || undefined,
          petShop: form.get("petShop") === "on",
        });
        if (!result.ok) return toast.error(result.data.error ?? "Produkti nuk u ruajt.");
        toast.success("Produkti u regjistrua.");
        formEl.reset();
        router.refresh();
      }}
    >
      <Input name="name" required placeholder="Emërtimi" />
      <Input name="sku" required placeholder="SKU" />
      <Input name="barcode" placeholder="Barkodi" />
      <select name="category" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">
        {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <select name="supplierId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">
        <option value="">Pa furnitor</option>
        {suppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <select name="branchId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">
        {branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <Input name="unit" defaultValue="copë" />
      <Input name="purchasePrice" type="number" step="0.01" required placeholder="Çmimi i blerjes" />
      <Input name="priceAll" type="number" step="0.01" required placeholder="Çmimi i shitjes" />
      <Input name="taxRate" type="number" step="0.01" defaultValue={20} placeholder="Taksa %" />
      <Input name="quantity" type="number" step="0.01" defaultValue={0} placeholder="Sasia" />
      <Input name="minStock" type="number" step="0.01" defaultValue={0} placeholder="Stoku minimal" />
      <Input name="lotNumber" placeholder="Numri i lotit" />
      <AlbanianDateField name="expiresAt" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="petShop" /> Shitet në Pet Shop</label>
      <Button type="submit" className="md:col-span-3">Regjistro produktin</Button>
    </form>
  );
}

export function SupplierForm() {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/suppliers", { name: form.get("name"), phone: form.get("phone"), email: form.get("email") });
        if (!result.ok) return toast.error(result.data.error ?? "Furnitori nuk u ruajt.");
        formEl.reset();
        router.refresh();
      }}
    >
      <Input name="name" required placeholder="Furnitori" />
      <Input name="phone" placeholder="Telefoni" />
      <Input name="email" type="email" placeholder="Email" />
      <Button type="submit" className="md:col-span-3">Shto furnitor</Button>
    </form>
  );
}

export function MovementForm({ items, branches }: { items: Array<{ id: string; name: string }>; branches: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send("/api/inventory/movements", {
          itemId: form.get("itemId"),
          branchId: form.get("branchId"),
          kind: form.get("kind"),
          quantity: Number(form.get("quantity")),
          lotNumber: form.get("lotNumber") || undefined,
          expiresAt: form.get("expiresAt") || undefined,
          reason: form.get("reason"),
        });
        if (!result.ok) return toast.error(result.data.error ?? "Lëvizja nuk u regjistrua.");
        toast.success("Lëvizja u regjistrua.");
        router.refresh();
      }}
    >
      <select name="kind" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">
        <option value="IN">Hyrje</option>
        <option value="OUT">Dalje</option>
      </select>
      <select name="itemId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <select name="branchId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <Input name="quantity" type="number" step="0.01" required placeholder="Sasia" />
      <Input name="lotNumber" placeholder="Loti, për hyrje" />
      <AlbanianDateField name="expiresAt" />
      <Input name="reason" required placeholder="Arsyeja e dokumentuar" className="md:col-span-2" />
      <Button type="submit">Regjistro lëvizjen</Button>
    </form>
  );
}

export function TransferForm({
  lots,
  branches,
}: {
  lots: Array<{ id: string; itemId: string; label: string; branchId: string }>;
  branches: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const lot = lots.find((item) => item.id === form.get("lotId"));
        const result = await send("/api/inventory/transfers", {
          itemId: lot?.itemId,
          lotId: form.get("lotId"),
          fromBranchId: lot?.branchId,
          toBranchId: form.get("toBranchId"),
          quantity: Number(form.get("quantity")),
          reason: form.get("reason"),
        });
        if (!result.ok) return toast.error(result.data.error ?? "Transferimi nuk u krye.");
        toast.success("Transferimi u krye.");
        router.refresh();
      }}
    >
      <select name="lotId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm md:col-span-2">{lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.label}</option>)}</select>
      <select name="toBranchId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <Input name="quantity" type="number" step="0.01" required placeholder="Sasia" />
      <Input name="reason" required placeholder="Arsyeja e transferimit" />
      <Button type="submit">Transfero</Button>
    </form>
  );
}

export function AdjustForm({ lots }: { lots: Array<{ id: string; label: string }> }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send("/api/inventory/adjust", {
          lotId: form.get("lotId"),
          countedQty: Number(form.get("countedQty")),
          reason: form.get("reason"),
        });
        if (!result.ok) return toast.error(result.data.error ?? "Korrigjimi nuk u ruajt.");
        toast.success("Korrigjimi u dokumentua.");
        router.refresh();
      }}
    >
      <select name="lotId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.label}</option>)}</select>
      <Input name="countedQty" type="number" step="0.01" required placeholder="Sasia e saktë" />
      <Input name="reason" required placeholder="Arsyeja e korrigjimit" />
      <Button type="submit" className="md:col-span-3">Ruaj korrigjimin</Button>
    </form>
  );
}

export function PurchaseForm({
  suppliers,
  items,
  branches,
}: {
  suppliers: Array<{ id: string; name: string }>;
  items: Array<{ id: string; name: string }>;
  branches: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send("/api/purchases", {
          supplierId: form.get("supplierId"),
          branchId: form.get("branchId"),
          lines: [{
            itemId: form.get("itemId"),
            quantity: Number(form.get("quantity")),
            unitCost: Number(form.get("unitCost")),
            lotNumber: form.get("lotNumber"),
            expiresAt: form.get("expiresAt") || undefined,
          }],
        });
        if (!result.ok) return toast.error(result.data.error ?? "Porosia nuk u ruajt.");
        toast.success("Porosia e furnizimit u krijua.");
        router.refresh();
      }}
    >
      <select name="supplierId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{suppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <select name="itemId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <select name="branchId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <Input name="quantity" type="number" step="0.01" required placeholder="Sasia" />
      <Input name="unitCost" type="number" step="0.01" required placeholder="Kosto" />
      <Input name="lotNumber" required placeholder="Loti" />
      <AlbanianDateField name="expiresAt" />
      <Button type="submit">Krijo porosinë</Button>
    </form>
  );
}

export function ReceiveButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  return (
    <Button size="sm" variant="outline" onClick={async () => {
      const result = await send(`/api/purchases/${orderId}/receive`, {});
      if (!result.ok) return toast.error(result.data.error ?? "Porosia nuk u mor.");
      toast.success("Furnizimi hyri në magazinë.");
      router.refresh();
    }}>Merr furnizimin</Button>
  );
}

export function CountPanel({
  branches,
  openCount,
}: {
  branches: Array<{ id: string; name: string }>;
  openCount: null | { id: string; lines: Array<{ id: string; label: string; expectedQty: string; countedQty: string }> };
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  if (!openCount) {
    return (
      <form
        className="flex flex-wrap gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await send("/api/counts", { branchId: form.get("branchId"), note: "Inventarizim fizik" });
          if (!result.ok) return toast.error(result.data.error ?? "Inventarizimi nuk u hap.");
          router.refresh();
        }}
      >
        <select name="branchId" className="h-9 w-full min-w-0 rounded-lg border bg-background px-3 text-sm">{branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <Button type="submit">Nis inventarizimin</Button>
      </form>
    );
  }
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const result = await send(`/api/counts/${openCount.id}`, {
          lines: openCount.lines.map((line) => ({ id: line.id, countedQty: Number(values[line.id] ?? line.countedQty) })),
        });
        if (!result.ok) return toast.error(result.data.error ?? "Inventarizimi nuk u mbyll.");
        toast.success("Inventarizimi u postua me korrigjime të dokumentuara.");
        router.refresh();
      }}
    >
      {openCount.lines.map((line) => (
        <label key={line.id} className="grid gap-1 text-sm md:grid-cols-[1fr_8rem]">
          <span>{line.label} · sistemi {line.expectedQty}</span>
          <Input value={values[line.id] ?? line.countedQty} onChange={(event) => setValues((current) => ({ ...current, [line.id]: event.target.value }))} />
        </label>
      ))}
      <Button type="submit">Posto inventarizimin</Button>
    </form>
  );
}

export function PosTerminal({ products }: { products: Array<{ id: string; name: string; priceAll: number; taxRate: number; barcode: string | null }> }) {
  const router = useRouter();
  const [cart, setCart] = useState<Array<{ itemId: string; name: string; quantity: number; priceAll: number; taxRate: number }>>([]);
  const total = useMemo(() => cart.reduce((sum, line) => sum + line.quantity * line.priceAll * (1 + line.taxRate / 100), 0), [cart]);

  function add(item: { id: string; name: string; priceAll: number; taxRate: number }) {
    setCart((current) => {
      const existing = current.find((line) => line.itemId === item.id);
      if (existing) return current.map((line) => line.itemId === item.id ? { ...line, quantity: line.quantity + 1 } : line);
      return [...current, { itemId: item.id, name: item.name, quantity: 1, priceAll: item.priceAll, taxRate: item.taxRate }];
    });
  }

  return (
    <div className="space-y-3">
      <BarcodeScan onFound={(item) => {
        const product = products.find((row) => row.id === item.id);
        if (!product) return toast.error("Ky produkt nuk shitet në Pet Shop.");
        add(product);
      }} />
      <div className="grid gap-2 md:grid-cols-2">
        {products.map((product) => (
          <button key={product.id} type="button" className="rounded-xl bg-muted/50 px-3 py-2 text-left text-sm" onClick={() => add(product)}>
            {product.name} · {product.priceAll} ALL · TVSH {product.taxRate}%
          </button>
        ))}
      </div>
      <div className="rounded-2xl border p-3 text-sm">
        {cart.length === 0 && <p className="text-muted-foreground">Shporta është bosh.</p>}
        {cart.map((line) => <p key={line.itemId}>{line.name} × {line.quantity}</p>)}
        <p className="mt-2 font-medium">Totali me taksë: {Math.round(total)} ALL</p>
        <Button
          className="mt-2"
          disabled={cart.length === 0}
          onClick={async () => {
            const result = await send("/api/pos", { lines: cart.map((line) => ({ itemId: line.itemId, quantity: line.quantity })) });
            if (!result.ok) return toast.error(result.data.error ?? "Shitja nuk u krye.");
            toast.success(`Shitja u ruajt te fatura ${result.data.invoice.number}.`);
            setCart([]);
            router.refresh();
          }}
        >
          Paguaj dhe zbbrit magazinën
        </Button>
      </div>
    </div>
  );
}
