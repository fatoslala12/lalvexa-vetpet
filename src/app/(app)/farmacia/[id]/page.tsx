import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { categoryLabel, expiryBucket, moveLabel } from "@/lib/inventory";
import { Skeleton } from "@/components/ui/skeleton";

async function ProductBody({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("pharmacy", "VIEW");
  if (!user) return <Denied />;
  const { id } = await params;
  const item = await prisma.inventoryItem.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      supplier: true,
      lots: { include: { branch: true }, orderBy: { expiresAt: "asc" } },
      movements: { include: { branch: true, actor: true, lot: true }, orderBy: { createdAt: "desc" }, take: 40 },
    },
  });
  if (!item) notFound();

  return (
    <div className="space-y-5">
      <Link href="/farmacia?tab=produktet" className="text-sm text-primary">Kthehu te produktet</Link>
      <div>
        <h1 className="page-title">{item.name}</h1>
        <p className="text-sm text-muted-foreground">{item.sku} · {item.barcode ?? "pa barkod"} · {categoryLabel[item.category]}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {[
          ["Stoku", `${item.quantity.toString()} ${item.unit}`],
          ["Çmimi i shitjes", formatMoney(Number(item.priceAll))],
          ["Furnitori", item.supplier?.name ?? "Pa furnitor"],
        ].map(([label, value]) => (
          <div key={label} className="surface-card p-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 font-medium">{value}</p>
          </div>
        ))}
      </div>
      <section className="surface-card p-4">
        <h2 className="section-title">Lotet</h2>
        <div className="mt-3 space-y-2 text-sm">
          {item.lots.length === 0 && <p className="text-muted-foreground">Nuk ka lote.</p>}
          {item.lots.map((lot) => (
            <p key={lot.id}>
              {lot.lotNumber} · {lot.branch.name} · {lot.quantity.toString()} · {lot.expiresAt ? formatDate(lot.expiresAt) : "pa skadencë"}
              {expiryBucket(lot.expiresAt) ? ` · ${expiryBucket(lot.expiresAt)}` : ""}
            </p>
          ))}
        </div>
      </section>
      <section className="surface-card p-4">
        <h2 className="section-title">Historiku</h2>
        <div className="mt-3 space-y-2 text-sm">
          {item.movements.length === 0 && <p className="text-muted-foreground">Nuk ka lëvizje për këtë produkt.</p>}
          {item.movements.map((move) => (
            <p key={move.id}>{formatDateTime(move.createdAt)} · {moveLabel[move.kind]} · {move.quantity.toString()} · {move.lot?.lotNumber ?? "pa lot"} · {move.branch.name} · {move.actor.fullName}</p>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><ProductBody params={params} /></Suspense>;
}
