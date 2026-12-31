import Link from "next/link";
import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { ClientImportExport, OwnerForm } from "@/components/owner-actions";
import { ListSearch } from "@/components/chart-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ClientsBody({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireAccess("clients", "VIEW");
  if (!user) return <Denied />;
  const { q = "" } = await searchParams;
  const query = q.trim();
  const clients = await prisma.client.findMany({
    where: {
      clinicId: user.clinicId,
      ...(query
        ? {
            OR: [
              { fullName: { contains: query, mode: "insensitive" } },
              { firstName: { contains: query, mode: "insensitive" } },
              { lastName: { contains: query, mode: "insensitive" } },
              { phone: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: { _count: { select: { patients: true } } },
    orderBy: { fullName: "asc" },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pronarët</h1>
          <p className="text-sm text-muted-foreground">Një pronar mund të ketë disa kafshë</p>
        </div>
        <ClientImportExport canImport={userCan(user, "clients", "CREATE")} canExport={userCan(user, "clients", "EXPORT")} />
      </div>
      <ListSearch action="/klientet" placeholder="Kërko sipas emrit ose telefonit" defaultValue={query} />
      {userCan(user, "clients", "CREATE") && <OwnerForm />}
      {clients.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">{query ? "Nuk u gjet asnjë pronar." : "Nuk ka pronarë të regjistruar ende."}</CardContent></Card>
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
                  <p className="text-sm text-muted-foreground">{client._count.patients} kafshë</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ClientsBody searchParams={searchParams} />
    </Suspense>
  );
}
