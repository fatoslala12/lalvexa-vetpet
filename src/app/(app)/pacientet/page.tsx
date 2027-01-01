import Link from "next/link";
import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { AnimalForm, ImportExportBar, ListSearch } from "@/components/chart-actions";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { ensureClinicSpecies } from "@/lib/chart";
import { speciesLabel, sexLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { CollapsibleCreate } from "@/components/collapsible-create";
import { PatientBadge } from "@/components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function PatientsBody({ searchParams }: { searchParams: Promise<{ q?: string; new?: string }> }) {
  const user = await requireAccess("patients", "VIEW");
  if (!user) return <Denied />;
  const { q = "", new: openNew } = await searchParams;
  const query = q.trim();
  await ensureClinicSpecies(user.clinicId);

  const [patients, clients, species, vets] = await Promise.all([
    prisma.patient.findMany({
      where: {
        clinicId: user.clinicId,
        ...(query
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { patientCode: { contains: query, mode: "insensitive" } },
                { microchip: { contains: query, mode: "insensitive" } },
                { client: { fullName: { contains: query, mode: "insensitive" } } },
                { client: { phone: { contains: query, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: { client: true },
      orderBy: { name: "asc" },
    }),
    prisma.client.findMany({
      where: { clinicId: user.clinicId },
      select: { id: true, fullName: true, phone: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.clinicSpecies.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { clinicId: user.clinicId, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] }, active: true },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="page-title">Kafshët</h1>
          <p className="text-sm text-muted-foreground">{patients.length} kafshë në {user.clinicName}</p>
        </div>
        <ImportExportBar canImport={userCan(user, "patients", "CREATE")} canExport={userCan(user, "patients", "EXPORT")} />
      </div>
      <ListSearch action="/pacientet" placeholder="Kërko sipas emrit, pronarit, telefonit, mikroçipit ose ID-së" defaultValue={query} />
      {userCan(user, "patients", "CREATE") && (
        <CollapsibleCreate label="Regjistro kafshë" defaultOpen={openNew === "1"}>
          <AnimalForm
            clients={clients.map((client) => ({ id: client.id, label: `${client.fullName} · ${client.phone}` }))}
            species={species.map((item) => ({ code: item.code, name: item.name }))}
            vets={vets.map((vet) => ({ id: vet.id, label: vet.fullName }))}
          />
        </CollapsibleCreate>
      )}
      {patients.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">{query ? "Nuk u gjet asnjë kafshë për këtë kërkim." : "Nuk ka kafshë të regjistruara ende."}</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {patients.map((patient) => (
            <Link key={patient.id} href={`/pacientet/${patient.id}`}>
              <Card className="surface-card lift-card h-full border-0 shadow-none">
                <CardContent className="flex items-center gap-3 pt-4">
                  <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-medium">{patient.name}</p>
                      <PatientBadge status={patient.status} />
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {patient.patientCode} · {patient.speciesName ?? speciesLabel[patient.species]} · {patient.breed}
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

export default function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PatientsBody searchParams={searchParams} />
    </Suspense>
  );
}
