import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { addDays, formatDate, startOfTiraneDay } from "@/lib/format";
import { AppointmentBoard } from "@/components/appointment-board";
import { Skeleton } from "@/components/ui/skeleton";

async function AppointmentsBody({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const params = await searchParams;
  const openCreate = params.new === "1";
  const user = await requireAccess("appointments", "VIEW");
  if (!user) return <Denied />;
  const start = startOfTiraneDay();
  const end = addDays(start, 1);
  const [appointments, patients, vets] = await Promise.all([
    prisma.appointment.findMany({
      where: { clinicId: user.clinicId, startsAt: { gte: start, lt: end } },
      include: { patient: { include: { client: true } }, vet: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.patient.findMany({
      where: { clinicId: user.clinicId, status: { not: "DECEASED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { clinicId: user.clinicId, active: true, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Takimet</h1>
        <p className="text-sm text-muted-foreground">Axhenda e datës {formatDate(start)}</p>
      </div>
      <AppointmentBoard
        openCreate={openCreate && userCan(user, "appointments", "CREATE")}
        canCreate={userCan(user, "appointments", "CREATE")}
        canAdvance={userCan(user, "appointments", "UPDATE")}
        patients={patients}
        vets={vets}
        appointments={appointments.map((appointment) => ({
          id: appointment.id,
          startsAt: appointment.startsAt.toISOString(),
          reason: appointment.reason,
          room: appointment.room,
          status: appointment.status,
          vetName: appointment.vet.fullName,
          patient: {
            name: appointment.patient.name,
            species: appointment.patient.species,
            portraitHue: appointment.patient.portraitHue,
            clientName: appointment.patient.client.fullName,
          },
        }))}
      />
    </div>
  );
}

export default function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <AppointmentsBody searchParams={searchParams} />
    </Suspense>
  );
}
