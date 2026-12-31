import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { categoryLabel, expiryBucket, moveLabel } from "@/lib/inventory";
import { Denied } from "@/components/denied";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

async function PharmacyBody() {
  const user = await requireAccess("pharmacy", "VIEW");
  if (!user) return <Denied />;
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
      where: { clinicId: user.clinicId },
      include: { item: true, lot: true, branch: true, actor: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.purchaseOrder.findMany({
      where: { clinicId: user.clinicId },
      include: { supplier: true, branch: true, lines: { include: { item: true } } },
      orderBy: { orderedAt: "desc" },
      take: 12,
    }),
    prisma.stockCount.findFirst({
      where: { clinicId: user.clinicId, status: "OPEN" },
      include: { lines: { include: { lot: { include: { item: true, branch: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const low = items.filter((item) => Number(item.quantity) <= Number(item.minStock));
  const expiring = items.flatMap((item) =>
    item.lots
      .filter((lot) => Number(lot.quantity) > 0 && expiryBucket(lot.expiresAt))
      .map((lot) => ({ item, lot, bucket: expiryBucket(lot.expiresAt) })),
  );
  const lotOptions = items.flatMap((item) =>
    item.lots.map((lot) => ({
      id: lot.id,
      itemId: item.id,
      branchId: lot.branchId,
      label: `${item.name} · ${lot.lotNumber} · ${lot.branch.name} · ${lot.quantity.toString()}`,
    })),
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Farmacia dhe magazina</h1>
        <p className="text-sm text-muted-foreground">Produkte, lote, lëvizje dhe sinjalizime të {user.clinicName}.</p>
      </div>
      <BarcodeScan />
      <div className="grid gap-3 md:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Stok minimal</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {low.length === 0 && <p className="text-muted-foreground">Asnjë produkt nën stokun minimal.</p>}
            {low.map((item) => <p key={item.id}>{item.name} · {item.quantity.toString()} / {item.minStock.toString()} {item.unit}</p>)}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Skadenca 30 / 60 / 90 ditë</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {expiring.length === 0 && <p className="text-muted-foreground">Nuk ka lote pranë skadencës.</p>}
            {expiring.map(({ item, lot, bucket }) => (
              <p key={lot.id}>{item.name} · {lot.lotNumber} · {lot.expiresAt ? formatDate(lot.expiresAt) : ""} · {bucket}</p>
            ))}
          </CardContent>
        </Card>
      </div>
      {canWrite && (
        <>
          <ProductForm suppliers={suppliers} branches={branches} />
          <SupplierForm />
          <MovementForm items={items.map((item) => ({ id: item.id, name: item.name }))} branches={branches} />
          {lotOptions.length > 0 && <TransferForm lots={lotOptions} branches={branches} />}
          {lotOptions.length > 0 && <AdjustForm lots={lotOptions} />}
          {suppliers.length > 0 && items.length > 0 && (
            <PurchaseForm suppliers={suppliers} items={items.map((item) => ({ id: item.id, name: item.name }))} branches={branches} />
          )}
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
        </>
      )}
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Produktet</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {items.length === 0 && <p className="text-muted-foreground">Nuk ka produkte në magazinë.</p>}
          {items.map((item) => (
            <div key={item.id} className="rounded-xl bg-muted/40 px-3 py-2">
              <p className="font-medium">{item.name} · {item.sku} · {item.barcode ?? "pa barkod"}</p>
              <p className="text-muted-foreground">
                {categoryLabel[item.category]} · {item.supplier?.name ?? "Pa furnitor"} · {item.quantity.toString()} {item.unit} · blerje {formatMoney(Number(item.purchasePrice))} · shitje {formatMoney(Number(item.priceAll))} · TVSH {item.taxRate.toString()}% · minimum {item.minStock.toString()}
              </p>
              {item.lots.map((lot) => (
                <p key={lot.id} className="text-xs text-muted-foreground">
                  Lot {lot.lotNumber} · {lot.branch.name} · {lot.quantity.toString()} · {lot.expiresAt ? formatDate(lot.expiresAt) : "pa skadencë"}
                  {expiryBucket(lot.expiresAt) === "Skaduar" ? " · i bllokuar" : ""}
                </p>
              ))}
            </div>
          ))}
        </CardContent>
      </Card>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Porositë e furnizimit</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {orders.length === 0 && <p className="text-muted-foreground">Nuk ka porosi.</p>}
          {orders.map((order) => (
            <div key={order.id} className="flex flex-wrap items-center justify-between gap-2">
              <p>{order.supplier.name} · {order.branch.name} · {order.status === "RECEIVED" ? "E marrë" : "E porositur"} · {order.lines.map((line) => `${line.item.name} ${line.quantity.toString()}`).join(", ")}</p>
              {canWrite && order.status === "ORDERED" && <ReceiveButton orderId={order.id} />}
            </div>
          ))}
        </CardContent>
      </Card>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Historiku i lëvizjeve</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {movements.length === 0 && <p className="text-muted-foreground">Nuk ka lëvizje ende.</p>}
          {movements.map((move) => (
            <p key={move.id}>
              {formatDateTime(move.createdAt)} · {moveLabel[move.kind]} · {move.item.name} · {move.quantity.toString()} · {move.lot?.lotNumber ?? "pa lot"} · {move.branch.name} · {move.actor.fullName} · {move.reason}
              {move.invoiceId ? " · e lidhur me faturën" : ""}
            </p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PharmacyPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><PharmacyBody /></Suspense>;
}
