import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BrandMark } from "@/components/brand-mark";
import { PlatformConsole } from "@/components/platform-console";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function PlatformBody() {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN" || !userCan(user, "platform_clinics", "VIEW")) redirect("/paneli");

  const clinics = await prisma.clinic.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      city: true,
      nipt: true,
      subscription: true,
      _count: { select: { branches: true, users: true } },
    },
  });

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <BrandMark />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Administrimi LalVexa</h1>
        <p className="text-sm text-muted-foreground">
          Klinikat, konfigurimet dhe abonimet. Kartelat klinike nuk hapen nga ky panel.
        </p>
      </div>
      <div className="grid gap-3">
        {clinics.map((clinic) => (
          <Card key={clinic.id} className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle>{clinic.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>{clinic.city} · NIPT {clinic.nipt ?? "—"}</p>
              <p>{clinic._count.branches} degë · {clinic._count.users} përdorues</p>
              <p>Abonimi: {clinic.subscription?.plan ?? "Pa plan"} · {clinic.subscription?.status ?? "—"}</p>
              <p className="text-xs text-muted-foreground">ID: {clinic.id}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <PlatformConsole />
    </main>
  );
}

export default function PlatformPage() {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-96" />}>
      <PlatformBody />
    </Suspense>
  );
}
