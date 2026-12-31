import Link from "next/link";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { speciesLabel, sexLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { PatientBadge } from "@/components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function PatientsBody() {
  const user = await requireAccess("patients", "VIEW");
  if (!user) return <Denied />;
  const patients = await prisma.patient.findMany({
    where: { clinicId: user.clinicId },
    include: { client: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pacientët</h1>
        <p className="text-sm text-muted-foreground">{patients.length} pacientë në {user.clinicName}</p>
      </div>
      {patients.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Nuk ka pacientë të regjistruar ende.</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {patients.map((patient) => (
            <Link key={patient.id} href={`/pacientet/${patient.id}`}>
              <Card className="lift-card h-full border-0 shadow-sm">
                <CardContent className="flex items-center gap-3 pt-5">
                  <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-medium">{patient.name}</p>
                      <PatientBadge status={patient.status} />
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {speciesLabel[patient.species]} · {patient.breed}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {sexLabel[patient.sex]} · {patient.client.fullName}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PatientsBody />
    </Suspense>
  );
}
