import Link from "next/link";
import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { ClientImportExport, OwnerForm } from "@/components/owner-actions";
import { ListSearch } from "@/components/chart-actions";
import { CollapsibleCreate } from "@/components/collapsible-create";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ClientsBody({ searchParams }: { searchParams: Promise<{ q?: string; new?: string }> }) {
  const user = await requireAccess("clients", "VIEW");
  if (!user) return <Denied />;
  const { q = "", new: openNew } = await searchParams;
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
    <div className="space-y-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="page-title">Pronarët</h1>
          <p className="text-sm text-muted-foreground">Një pronar mund të ketë disa kafshë</p>
        </div>
        <ClientImportExport canImport={userCan(user, "clients", "CREATE")} canExport={userCan(user, "clients", "EXPORT")} />
      </div>
      <ListSearch action="/klientet" placeholder="Kërko sipas emrit ose telefonit" defaultValue={query} />
      {userCan(user, "clients", "CREATE") && (
        <CollapsibleCreate label="Regjistro pronar" defaultOpen={openNew === "1"}>
          <OwnerForm />
        </CollapsibleCreate>
      )}
      {clients.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">{query ? "Nuk u gjet asnjë pronar." : "Nuk ka pronarë të regjistruar ende."}</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {clients.map((client) => (
            <Link key={client.id} href={`/klientet/${client.id}`}>
              <Card className="surface-card lift-card border-0 shadow-none">
                <CardContent className="flex items-center justify-between gap-3 pt-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#132238] text-sm font-semibold text-white">{client.fullName.slice(0, 1)}</span>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{client.fullName}</p>
                      <p className="truncate text-sm text-muted-foreground">{client.phone} · {client.city}</p>
                    </div>
                  </div>
                  <p className="shrink-0 rounded-full bg-[#e7f6f4] px-2.5 py-1 text-xs font-medium text-[#0d766e]">{client._count.patients} kafshë</p>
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
