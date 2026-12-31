import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime } from "@/lib/format";
import { sexLabel, speciesLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { PatientBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function PatientBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAccess("patients", "VIEW");
  if (!user) return <Denied />;
  const showClinical = userCan(user, "clinical_records", "VIEW");
  const patient = await prisma.patient.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      client: true,
      visits: { orderBy: { visitedAt: "desc" }, include: { vet: true }, take: 8 },
      appointments: { orderBy: { startsAt: "desc" }, take: 6 },
    },
  });
  if (!patient) notFound();

  return (
    <div className="space-y-5">
      <Link href="/pacientet" className="text-sm text-primary">Kthehu te pacientët</Link>
      <Card className="border-0 shadow-sm">
        <CardContent className="flex flex-col gap-4 pt-6 md:flex-row md:items-center">
          <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} size={96} />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{patient.name}</h1>
              <PatientBadge status={patient.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {speciesLabel[patient.species]} · {patient.breed} · {sexLabel[patient.sex]}
            </p>
            <p className="mt-2 text-sm">
              Pronari: <Link href={`/klientet/${patient.clientId}`} className="text-primary">{patient.client.fullName}</Link>
            </p>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          ["Pesha", patient.weightKg ? `${patient.weightKg.toString()} kg` : "—"],
          ["Mikroçipi", patient.microchip ?? "—"],
          ["Lindja", patient.birthDate ? formatDate(patient.birthDate) : "—"],
          ["Ngjyra", patient.color ?? "—"],
          ["Alergjitë", patient.allergies ?? "Asnjë e shënuar"],
          ["Shënime", patient.notes ?? "—"],
        ].map(([label, value]) => (
          <Card key={label} className="border-0 shadow-sm">
            <CardHeader className="pb-1"><CardTitle className="text-sm text-muted-foreground">{label}</CardTitle></CardHeader>
            <CardContent className="text-sm font-medium">{value}</CardContent>
          </Card>
        ))}
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Historiku i vizitave</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {patient.visits.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka vizita të regjistruara.</p>}
          {patient.visits.map((visit) => (
            <div key={visit.id} className="rounded-2xl bg-muted/50 px-3 py-3">
              <p className="text-sm font-medium">{formatDateTime(visit.visitedAt)} · {visit.vet.fullName}</p>
              <p className="text-sm">{visit.complaint}</p>
              {showClinical && (
                <p className="text-xs text-muted-foreground">{visit.diagnosis} · {visit.treatment}</p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PatientBody params={params} />
    </Suspense>
  );
}
