import Link from "next/link";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ClientsBody() {
  const user = await requireAccess("clients", "VIEW");
  if (!user) return <Denied />;
  const clients = await prisma.client.findMany({
    where: { clinicId: user.clinicId },
    include: { _count: { select: { patients: true } } },
    orderBy: { fullName: "asc" },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Klientët</h1>
        <p className="text-sm text-muted-foreground">Pronarët e pacientëve të klinikës</p>
      </div>
      {clients.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Nuk ka klientë të regjistruar ende.</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {clients.map((client) => (
            <Link key={client.id} href={`/klientet/${client.id}`}>
              <Card className="lift-card border-0 shadow-sm">
                <CardContent className="flex items-center justify-between pt-5">
                  <div>
                    <p className="font-medium">{client.fullName}</p>
                    <p className="text-sm text-muted-foreground">{client.phone} · {client.city}</p>
                  </div>
                  <p className="text-sm text-muted-foreground">{client._count.patients} pacientë</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ClientsBody />
    </Suspense>
  );
}
