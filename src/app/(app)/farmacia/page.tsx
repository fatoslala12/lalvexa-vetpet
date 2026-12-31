import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/format";
import { Denied } from "@/components/denied";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InventoryForm } from "@/components/clinical-actions";
import { userCan } from "@/lib/auth";

async function PharmacyBody() {
  const user = await requireAccess("pharmacy", "VIEW");
  if (!user) return <Denied />;
  const [services, inventory] = await Promise.all([
    prisma.clinicService.findMany({
      where: { clinicId: user.clinicId, active: true },
      orderBy: { name: "asc" },
    }),
    prisma.inventoryItem.findMany({
      where: { clinicId: user.clinicId, active: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Farmacia</h1>
        <p className="text-sm text-muted-foreground">Shërbimet dhe materialet e {user.clinicName}</p>
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Lista e çmimeve</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {services.length === 0 && <p className="text-muted-foreground">Nuk ka artikuj të regjistruar.</p>}
          {services.map((service) => (
            <p key={service.id}>{service.name} · {formatMoney(Number(service.priceAll))}</p>
          ))}
        </CardContent>
      </Card>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Magazina</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {inventory.length === 0 && <p className="text-muted-foreground">Nuk ka produkte në magazinë.</p>}
          {inventory.map((item) => (
            <p key={item.id}>{item.name} · {item.quantity.toString()} {item.unit} · {formatMoney(Number(item.priceAll))}</p>
          ))}
          {userCan(user, "pharmacy", "CREATE") && <InventoryForm />}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PharmacyPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <PharmacyBody />
    </Suspense>
  );
}
