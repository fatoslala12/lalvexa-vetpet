import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { speciesLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function OwnerPatient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (user.role !== "PET_OWNER" || !user.clinicId || !user.clientId) redirect("/paneli");

  const patient = await prisma.patient.findFirst({
    where: { id, clinicId: user.clinicId, clientId: user.clientId },
    include: { visits: { orderBy: { visitedAt: "desc" }, take: 6 } },
  });
  if (!patient) notFound();

  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <Link href="/portali" className="text-sm text-primary">Kthehu</Link>
      <div className="flex items-center gap-3">
        <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} size={72} />
        <div>
          <h1 className="text-2xl font-semibold">{patient.name}</h1>
          <p className="text-sm text-muted-foreground">{speciesLabel[patient.species]} · {patient.breed}</p>
        </div>
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Kartela shëndetësore</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {patient.visits.length === 0 && <p className="text-muted-foreground">Nuk ka vizita të regjistruara.</p>}
          {patient.visits.map((visit) => (
            <p key={visit.id}>{formatDateTime(visit.visitedAt)} · {visit.diagnosis}</p>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}

export default function OwnerPatientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-80" />}>
      <OwnerPatient params={params} />
    </Suspense>
  );
}
