import { Suspense } from "react";
import Link from "next/link";
import { requireAccess, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { categoryLabel, expiryBucket, moveLabel } from "@/lib/inventory";
import { Denied } from "@/components/denied";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { PharmacyTable } from "@/components/pharmacy-table";
import { ActionDialog } from "@/components/action-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AdjustForm,
  BarcodeScan,
  CountPanel,
  MovementForm,
  ProductForm,
  PurchaseForm,
  ReceiveButton,
  SupplierForm,
  TransferForm,
} from "@/components/pharmacy-actions";

const tabs = [
  { id: "permbledhje", label: "Përmbledhje" },
  { id: "produktet", label: "Produktet" },
  { id: "lotet", label: "Lotet dhe skadencat" },
  { id: "levizjet", label: "Lëvizjet" },
  { id: "transferimet", label: "Transferimet" },
  { id: "furnitoret", label: "Furnitorët" },
  { id: "porosite", label: "Porositë" },
  { id: "inventarizimi", label: "Inventarizimi" },
];

async function PharmacyBody({ searchParams }: { searchParams: Promise<{ tab?: string; branchId?: string; dite?: string }> }) {
  const user = await requireAccess("pharmacy", "VIEW");
  if (!user) return <Denied />;
  const params = await searchParams;
  const tab = tabs.some((item) => item.id === params.tab) ? params.tab! : "permbledhje";
  const days = params.dite === "60" || params.dite === "90" ? Number(params.dite) : 30;
  const canWrite = userCan(user, "pharmacy", "CREATE") || userCan(user, "pharmacy", "UPDATE");
  const [items, suppliers, branches, movements, orders, openCount] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { clinicId: user.clinicId, active: true },
      include: { supplier: true, lots: { include: { branch: true }, orderBy: { expiresAt: "asc" } } },
      orderBy: { name: "asc" },
    }),
    prisma.supplier.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.branch.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { createdAt: "asc" } }),
    prisma.stockMovement.findMany({
      where: { clinicId: user.clinicId, ...(params.branchId ? { branchId: params.branchId } : {}) },
      include: { item: true, lot: true, branch: true, actor: true },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.purchaseOrder.findMany({
      where: { clinicId: user.clinicId, ...(params.branchId ? { branchId: params.branchId } : {}) },
      include: { supplier: true, branch: true, lines: { include: { item: true } } },
      orderBy: { orderedAt: "desc" },
      take: 20,
    }),
    prisma.stockCount.findFirst({
      where: { clinicId: user.clinicId, status: "OPEN" },
      include: { lines: { include: { lot: { include: { item: true, branch: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const scoped = params.branchId
    ? items.map((item) => ({ ...item, lots: item.lots.filter((lot) => lot.branchId === params.branchId) }))
    : items;
  const low = scoped.filter((item) => Number(item.quantity) <= Number(item.minStock));
  const lots = scoped.flatMap((item) => item.lots.filter((lot) => Number(lot.quantity) > 0).map((lot) => ({ item, lot })));
  const expiring = lots.filter(({ lot }) => {
    const bucket = expiryBucket(lot.expiresAt);
    if (!bucket) return false;
    if (bucket === "Skaduar" || bucket === "30 ditë") return true;
    if (days >= 60 && bucket === "60 ditë") return true;
    if (days >= 90 && bucket === "90 ditë") return true;
    return false;
  });
  const stockValue = scoped.reduce((sum, item) => sum + Number(item.quantity) * Number(item.purchasePrice), 0);
  const lotOptions = items.flatMap((item) =>
    item.lots.map((lot) => ({
      id: lot.id,
      itemId: item.id,
      branchId: lot.branchId,
      label: `${item.name} · ${lot.lotNumber} · ${lot.branch.name} · ${lot.quantity.toString()}`,
    })),
  );

  const rows = scoped.map((item) => {
    const nearest = item.lots.find((lot) => lot.expiresAt && Number(lot.quantity) > 0)?.expiresAt ?? null;
    const bucket = expiryBucket(nearest);
    const branchesOnItem = [...new Set(item.lots.map((lot) => lot.branch.name))];
    return {
      id: item.id,
      name: item.name,
      sku: item.sku,
      barcode: item.barcode ?? "—",
      category: categoryLabel[item.category],
      branch: branchesOnItem.join(", ") || "—",
      supplier: item.supplier?.name ?? "Pa furnitor",
      stock: `${item.quantity.toString()} ${item.unit}`,
      price: formatMoney(Number(item.priceAll)),
      expiry: nearest ? formatDate(nearest) : "Pa skadencë",
      status: Number(item.quantity) <= Number(item.minStock) ? "Stok i ulët" : bucket ?? "Në rregull",
    };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="page-title">Farmacia dhe magazina</h1>
          <p className="text-sm text-muted-foreground">Produktet, lotet dhe lëvizjet e {user.clinicName}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionDialog label="Skano barkodin" title="Skanimi i barkodit" description="Shkruaj ose skano kodin. Në telefon mund të përdorësh tastierën e skanerit.">
            <BarcodeScan />
          </ActionDialog>
          {canWrite && (
            <ActionDialog label="Produkt i ri" title="Regjistro produkt" variant="default">
              <ProductForm suppliers={suppliers} branches={branches} />
            </ActionDialog>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Produktet", String(scoped.length)],
          ["Stoku minimal", String(low.length)],
          ["Skadenca", String(expiring.length)],
          ["Vlera e magazinës", formatMoney(stockValue)],
        ].map(([label, value]) => (
          <div key={label} className="surface-card p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="kpi-value mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <WorkspaceTabs base="/farmacia" current={tab} tabs={tabs} />

      {tab === "permbledhje" && (
        <div className="space-y-3">
          <div className="grid gap-3 lg:grid-cols-2">
            <section className="surface-card p-3">
              <h2 className="section-title">Stok minimal</h2>
              <div className="mt-2 space-y-1 text-sm">
                {low.length === 0 && <p className="text-muted-foreground">Asnjë produkt nën stokun minimal.</p>}
                {low.map((item) => <p key={item.id}><Link className="text-primary" href={`/farmacia/${item.id}`}>{item.name}</Link> · {item.quantity.toString()} / {item.minStock.toString()} {item.unit}</p>)}
              </div>
            </section>
            <section className="surface-card p-3">
              <h2 className="section-title">Skadencat</h2>
              <div className="mt-2 flex gap-2 text-sm">
                {[30, 60, 90].map((value) => (
                  <Link key={value} href={`/farmacia?tab=lotet&dite=${value}`} className="rounded-lg border px-2 py-1">{value} ditë</Link>
                ))}
              </div>
              <div className="mt-2 space-y-1 text-sm">
                {expiring.length === 0 && <p className="text-muted-foreground">Nuk ka lote në këtë afat.</p>}
                {expiring.slice(0, 8).map(({ item, lot }) => (
                  <p key={lot.id}>{item.name} · {lot.lotNumber} · {lot.expiresAt ? formatDate(lot.expiresAt) : ""} · {expiryBucket(lot.expiresAt) ?? "Skaduar"}</p>
                ))}
              </div>
            </section>
          </div>
          <PharmacyTable rows={rows} />
        </div>
      )}

      {tab === "produktet" && <PharmacyTable rows={rows} />}

      {tab === "lotet" && (
        <section className="surface-card overflow-auto p-4">
          <div className="mb-3 flex gap-2 text-sm">
            {[30, 60, 90].map((value) => (
              <Link key={value} href={`/farmacia?tab=lotet&dite=${value}`} className={`rounded-lg px-2 py-1 ${days === value ? "bg-primary text-primary-foreground" : "border"}`}>{value} ditë</Link>
            ))}
          </div>
          <div className="space-y-2 text-sm">
            {lots.length === 0 && <p className="text-muted-foreground">Nuk ka lote me stok.</p>}
            {lots.map(({ item, lot }) => (
              <p key={lot.id}>
                <Link className="text-primary" href={`/farmacia/${item.id}`}>{item.name}</Link>
                {" · "}{lot.lotNumber} · {lot.branch.name} · {lot.quantity.toString()} · {lot.expiresAt ? formatDate(lot.expiresAt) : "pa skadencë"}
                {expiryBucket(lot.expiresAt) ? ` · ${expiryBucket(lot.expiresAt)}` : ""}
              </p>
            ))}
          </div>
        </section>
      )}

      {tab === "levizjet" && (
        <div className="space-y-3">
          {canWrite && (
            <ActionDialog label="Regjistro lëvizje" title="Lëvizje magazine">
              <MovementForm items={items.map((item) => ({ id: item.id, name: item.name }))} branches={branches} />
            </ActionDialog>
          )}
          <section className="surface-card space-y-2 p-4 text-sm">
            {movements.length === 0 && <p className="text-muted-foreground">Nuk ka lëvizje ende.</p>}
            {movements.map((move) => (
              <p key={move.id}>
                {formatDateTime(move.createdAt)} · {moveLabel[move.kind]} · {move.item.name} · {move.quantity.toString()} · {move.lot?.lotNumber ?? "pa lot"} · {move.branch.name} · {move.actor.fullName} · {move.reason}
              </p>
            ))}
          </section>
        </div>
      )}

      {tab === "transferimet" && (
        <div className="space-y-3">
          {canWrite && lotOptions.length > 0 && (
            <>
              <ActionDialog label="Transfero" title="Transferim ndërmjet degëve"><TransferForm lots={lotOptions} branches={branches} /></ActionDialog>
              <ActionDialog label="Korrigjo stokun" title="Korrigjim stoku"><AdjustForm lots={lotOptions} /></ActionDialog>
            </>
          )}
          {!canWrite && <p className="text-sm text-muted-foreground">Nuk ke leje për transferime.</p>}
        </div>
      )}

      {tab === "furnitoret" && (
        <div className="space-y-3">
          {canWrite && <ActionDialog label="Furnitor i ri" title="Regjistro furnitor"><SupplierForm /></ActionDialog>}
          <section className="surface-card space-y-1 p-4 text-sm">
            {suppliers.length === 0 && <p className="text-muted-foreground">Nuk ka furnitorë.</p>}
            {suppliers.map((supplier) => <p key={supplier.id}>{supplier.name}</p>)}
          </section>
        </div>
      )}

      {tab === "porosite" && (
        <div className="space-y-3">
          {canWrite && suppliers.length > 0 && items.length > 0 && (
            <ActionDialog label="Porosi e re" title="Porosi furnizimi">
              <PurchaseForm suppliers={suppliers} items={items.map((item) => ({ id: item.id, name: item.name }))} branches={branches} />
            </ActionDialog>
          )}
          <section className="surface-card space-y-2 p-4 text-sm">
            {orders.length === 0 && <p className="text-muted-foreground">Nuk ka porosi.</p>}
            {orders.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-2">
                <p>{order.supplier.name} · {order.branch.name} · {order.status === "RECEIVED" ? "E marrë" : "E porositur"} · {order.lines.map((line) => `${line.item.name} ${line.quantity.toString()}`).join(", ")}</p>
                {canWrite && order.status === "ORDERED" && <ReceiveButton orderId={order.id} />}
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "inventarizimi" && canWrite && (
        <CountPanel
          branches={branches}
          openCount={openCount ? {
            id: openCount.id,
            lines: openCount.lines.map((line) => ({
              id: line.id,
              label: `${line.lot.item.name} · ${line.lot.lotNumber} · ${line.lot.branch.name}`,
              expectedQty: line.expectedQty.toString(),
              countedQty: line.countedQty.toString(),
            })),
          } : null}
        />
      )}
      {tab === "inventarizimi" && !canWrite && <p className="text-sm text-muted-foreground">Nuk ke leje për inventarizim.</p>}
    </div>
  );
}

export default function PharmacyPage({ searchParams }: { searchParams: Promise<{ tab?: string; branchId?: string; dite?: string }> }) {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><PharmacyBody searchParams={searchParams} /></Suspense>;
}
