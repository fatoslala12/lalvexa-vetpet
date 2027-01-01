import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatMoney } from "@/lib/format";
import { Denied } from "@/components/denied";
import { PosTerminal } from "@/components/pharmacy-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function Body() {
  const user = await requireAccess("pharmacy", "VIEW");
  if (!user) return <Denied />;
  if (!user.modules.includes("petshop")) return <Denied />;
  const clinic = await prisma.clinic.findUnique({ where: { id: user.clinicId } });
  if (!clinic?.petShopEnabled) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Pet Shop</h1>
        <p className="text-sm text-muted-foreground">Moduli është opsional dhe nuk është aktiv për këtë klinikë.</p>
      </div>
    );
  }
  const [products, sales] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { clinicId: user.clinicId, active: true, petShop: true },
      orderBy: { name: "asc" },
    }),
    prisma.posSale.findMany({
      where: { clinicId: user.clinicId },
      include: { invoice: true, actor: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pet Shop</h1>
        <p className="text-sm text-muted-foreground">POS për ushqime, aksesorë dhe produkte higjienike. Shitja zbret lotin me FEFO dhe krijon faturë.</p>
      </div>
      <PosTerminal products={products.map((item) => ({
        id: item.id,
        name: item.name,
        priceAll: Number(item.priceAll),
        taxRate: Number(item.taxRate),
        barcode: item.barcode,
      }))} />
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Shitjet e fundit</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {sales.length === 0 && <p className="text-muted-foreground">Nuk ka shitje ende.</p>}
          {sales.map((sale) => (
            <p key={sale.id}>{formatDateTime(sale.createdAt)} · {sale.invoice.number} · {formatMoney(Number(sale.total))} · {sale.actor.fullName}</p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PetShopPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Body /></Suspense>;
}
