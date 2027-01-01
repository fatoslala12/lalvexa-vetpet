import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { addDays, formatTime, startOfTiraneDay } from "@/lib/format";
import { appointmentStatusLabel, speciesLabel } from "@/lib/labels";
import { BrandMark } from "@/components/brand-mark";
import { WaitMinutes, WaitingMonitorRefresh } from "@/components/waiting-monitor";
import { Skeleton } from "@/components/ui/skeleton";

async function MonitorBody({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const clinic = await prisma.clinic.findUnique({ where: { waitingRoomToken: token } });
  if (!clinic?.active) notFound();

  const start = startOfTiraneDay();
  const end = addDays(start, 1);
  const appointments = await prisma.appointment.findMany({
    where: {
      clinicId: clinic.id,
      startsAt: { gte: start, lt: end },
      status: { in: ["CHECKED_IN", "WAITING", "IN_PROGRESS"] },
    },
    include: { patient: true, roomRef: true },
    orderBy: [{ priority: "desc" }, { arrivedAt: "asc" }, { startsAt: "asc" }],
  });

  return (
    <main className="min-h-screen bg-background px-6 py-8">
      <WaitingMonitorRefresh />
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <BrandMark />
          <p className="text-sm text-muted-foreground">{clinic.name}</p>
        </div>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Salla e pritjes</h1>
          <p className="text-sm text-muted-foreground">Radha shfaqet pa të dhëna të pronarit.</p>
        </div>
        {appointments.length === 0 && (
          <p className="rounded-3xl border bg-card py-16 text-center text-muted-foreground">Nuk ka pacientë në pritje.</p>
        )}
        <div className="grid gap-3">
          {appointments.map((appointment, index) => (
            <div key={appointment.id} className="flex items-center gap-4 rounded-3xl border bg-card px-5 py-4">
              <p className="w-10 text-2xl font-semibold">{index + 1}</p>
              <div className="min-w-0 flex-1">
                <p className="text-xl font-medium">{appointment.patient.name}</p>
                <p className="text-sm text-muted-foreground">
                  {speciesLabel[appointment.patient.species]} · {appointment.roomRef?.name ?? appointment.room ?? "Kabinet"}
                  {" · "}
                  <WaitMinutes since={(appointment.arrivedAt ?? appointment.startsAt).toISOString()} />
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium">{appointmentStatusLabel[appointment.status]}</p>
                <p className="text-xs text-muted-foreground">{formatTime(appointment.startsAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default function WaitingMonitorPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-64" />}>
      <MonitorBody params={params} />
    </Suspense>
  );
}
