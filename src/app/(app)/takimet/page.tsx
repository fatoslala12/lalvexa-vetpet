import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  formatDate,
  monthGrid,
  startOfTiraneYmd,
  tiraneYmd,
  weekDays,
} from "@/lib/format";
import { ensureWaitingRoomToken, isYmd, sweepReminders } from "@/lib/schedule";
import { CalendarBoard, type CalendarView } from "@/components/calendar-board";
import { QueueActions } from "@/components/portal-staff";
import { formatDateTime } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";

const views = new Set<CalendarView>(["ditor", "javor", "mujor", "liste", "veteriner", "kabinet", "dege"]);

async function AppointmentsBody({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; view?: string; date?: string }>;
}) {
  const params = await searchParams;
  const user = await requireAccess("appointments", "VIEW");
  if (!user) return <Denied />;

  const view = views.has(params.view as CalendarView) ? (params.view as CalendarView) : "ditor";
  const date = isYmd(params.date) ? params.date : tiraneYmd(new Date());
  const days = view === "mujor" ? monthGrid(date) : view === "javor" || view === "liste" ? weekDays(date) : [date];
  const start = startOfTiraneYmd(days[0]);
  const end = addDays(startOfTiraneYmd(days[days.length - 1]), 1);

  await sweepReminders(user.clinicId);
  const monitorToken = await ensureWaitingRoomToken(user.clinicId);

  const [appointments, patients, vets, rooms, branches, services, waitlist, hours, absences, bookings, changes] = await Promise.all([
    prisma.appointment.findMany({
      where: { clinicId: user.clinicId, startsAt: { gte: start, lt: end } },
      include: { patient: { include: { client: true } }, vet: true, roomRef: true, branch: true, service: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.patient.findMany({
      where: { clinicId: user.clinicId, status: { not: "DECEASED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, client: { select: { fullName: true } } },
    }),
    prisma.user.findMany({
      where: { clinicId: user.clinicId, active: true, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
    prisma.room.findMany({
      where: { clinicId: user.clinicId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, branchId: true },
    }),
    prisma.branch.findMany({
      where: { clinicId: user.clinicId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.clinicService.findMany({
      where: { clinicId: user.clinicId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, durationMin: true },
    }),
    prisma.waitlistEntry.findMany({
      where: { clinicId: user.clinicId, status: "OPEN" },
      include: { patient: { include: { client: true } } },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    }),
    prisma.vetHours.findMany({
      where: { clinicId: user.clinicId },
      include: { user: true },
      orderBy: [{ userId: "asc" }, { weekday: "asc" }],
    }),
    prisma.vetAbsence.findMany({
      where: { clinicId: user.clinicId, endsAt: { gte: start } },
      include: { user: true },
      orderBy: { startsAt: "asc" },
      take: 12,
    }),
    prisma.bookingRequest.findMany({
      where: { clinicId: user.clinicId, status: "PENDING" },
      orderBy: { preferredAt: "asc" },
      take: 12,
    }),
    prisma.appointmentChange.findMany({
      where: { clinicId: user.clinicId, status: "PENDING" },
      include: { appointment: { include: { patient: true } } },
      orderBy: { createdAt: "asc" },
      take: 12,
    }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Kalendari</h1>
        <p className="text-sm text-muted-foreground">Axhenda e {user.clinicName} · {formatDate(`${date}T12:00:00Z`)}</p>
      </div>
      {(bookings.length > 0 || changes.length > 0) && userCan(user, "appointments", "UPDATE") && (
        <div className="grid gap-3 lg:grid-cols-2">
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="font-medium">Kërkesa rezervimi</h2>
            {bookings.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Nuk ka kërkesa në pritje.</p>}
            {bookings.map((booking) => (
              <div key={booking.id} className="mt-3 flex items-center justify-between gap-3 text-sm">
                <p>{booking.petName} · {booking.ownerName} · {formatDateTime(booking.preferredAt)}</p>
                <QueueActions id={booking.id} kind="booking" />
              </div>
            ))}
          </section>
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="font-medium">Ndryshime takimi</h2>
            {changes.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Nuk ka kërkesa ndryshimi.</p>}
            {changes.map((change) => (
              <div key={change.id} className="mt-3 flex items-center justify-between gap-3 text-sm">
                <p>{change.appointment.patient.name} · {formatDateTime(change.requestedAt)}</p>
                <QueueActions id={change.id} kind="change" />
              </div>
            ))}
          </section>
        </div>
      )}
      <CalendarBoard
        view={view}
        date={date}
        days={days}
        openCreate={params.new === "1" && userCan(user, "appointments", "CREATE")}
        canCreate={userCan(user, "appointments", "CREATE")}
        canUpdate={userCan(user, "appointments", "UPDATE")}
        canOpenVisit={userCan(user, "clinical_records", "VIEW") && userCan(user, "appointments", "UPDATE")}
        canComplete={userCan(user, "appointments", "APPROVE") || user.role === "VET"}
        monitorHref={monitorToken ? `/salla/${monitorToken}` : "/pritja"}
        patients={patients.map((patient) => ({ id: patient.id, name: patient.name, clientName: patient.client.fullName }))}
        vets={vets.map((vet) => ({ id: vet.id, name: vet.fullName }))}
        rooms={rooms}
        branches={branches}
        services={services}
        waitlist={waitlist.map((entry) => ({
          id: entry.id,
          patientId: entry.patientId,
          patientName: entry.patient.name,
          clientName: entry.patient.client.fullName,
          priority: entry.priority,
          notes: entry.notes,
        }))}
        hoursRows={hours.map((row) => ({
          id: row.id,
          vetName: row.user.fullName,
          weekday: row.weekday,
          startMin: row.startMin,
          endMin: row.endMin,
        }))}
        absences={absences.map((absence) => ({
          id: absence.id,
          vetName: absence.user.fullName,
          kind: absence.kind,
          startsAt: absence.startsAt.toISOString(),
          endsAt: absence.endsAt.toISOString(),
        }))}
        appointments={appointments.map((appointment) => ({
          id: appointment.id,
          startsAt: appointment.startsAt.toISOString(),
          endsAt: appointment.endsAt.toISOString(),
          reason: appointment.reason,
          status: appointment.status,
          priority: appointment.priority,
          vetId: appointment.vetId,
          vetName: appointment.vet.fullName,
          roomId: appointment.roomId,
          roomName: appointment.roomRef?.name ?? appointment.room,
          branchId: appointment.branchId,
          branchName: appointment.branch?.name ?? null,
          serviceName: appointment.service?.name ?? null,
          patientId: appointment.patientId,
          patient: {
            name: appointment.patient.name,
            species: appointment.patient.species,
            portraitHue: appointment.patient.portraitHue,
            photo: Boolean(appointment.patient.photoPath),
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
  searchParams: Promise<{ new?: string; view?: string; date?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <AppointmentsBody searchParams={searchParams} />
    </Suspense>
  );
}
