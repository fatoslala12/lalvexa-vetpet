import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { speciesLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ClientBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAccess("clients", "VIEW");
  if (!user) return <Denied />;
  const client = await prisma.client.findFirst({
    where: { id, clinicId: user.clinicId },
    include: { patients: true },
  });
  if (!client) notFound();

  return (
    <div className="space-y-5">
      <Link href="/klientet" className="text-sm text-primary">Kthehu te klientët</Link>
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle>{client.fullName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>{client.phone}</p>
          <p>{client.email ?? "Pa email"}</p>
          <p>{client.address ?? client.city}</p>
        </CardContent>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {client.patients.map((patient) => (
          <Link key={patient.id} href={`/pacientet/${patient.id}`}>
            <Card className="lift-card border-0 shadow-sm">
              <CardContent className="flex items-center gap-3 pt-5">
                <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} />
                <div>
                  <p className="font-medium">{patient.name}</p>
                  <p className="text-sm text-muted-foreground">{speciesLabel[patient.species]} · {patient.breed}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <ClientBody params={params} />
    </Suspense>
  );
}
