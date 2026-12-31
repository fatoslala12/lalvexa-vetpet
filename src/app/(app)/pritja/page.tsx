import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { addDays, startOfTiraneDay } from "@/lib/format";
import { ensureWaitingRoomToken } from "@/lib/schedule";
import { WaitingRoom } from "@/components/waiting-room";
import { Skeleton } from "@/components/ui/skeleton";

async function WaitingBody() {
  const user = await requireAccess("appointments", "VIEW");
  if (!user) return <Denied />;
  const start = startOfTiraneDay();
  const end = addDays(start, 1);
  const token = await ensureWaitingRoomToken(user.clinicId);
  const appointments = await prisma.appointment.findMany({
    where: {
      clinicId: user.clinicId,
      startsAt: { gte: start, lt: end },
      status: { in: ["CONFIRMED", "CHECKED_IN", "WAITING", "IN_PROGRESS"] },
    },
    include: { patient: { include: { client: true } }, vet: true, roomRef: true },
    orderBy: [{ priority: "desc" }, { arrivedAt: "asc" }, { startsAt: "asc" }],
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Salla e pritjes</h1>
        <p className="text-sm text-muted-foreground">Ekrani i recepsionit për {user.clinicName}. Përditësohet vetë çdo 15 sekonda.</p>
      </div>
      <WaitingRoom
        canUpdate={userCan(user, "appointments", "UPDATE")}
        canOpenVisit={userCan(user, "clinical_records", "VIEW") && userCan(user, "appointments", "UPDATE")}
        monitorHref={token ? `/salla/${token}` : "/pritja"}
        initial={appointments.map((appointment) => ({
          id: appointment.id,
          status: appointment.status,
          priority: appointment.priority,
          startsAt: appointment.startsAt.toISOString(),
          arrivedAt: appointment.arrivedAt?.toISOString() ?? null,
          vetName: appointment.vet.fullName,
          roomName: appointment.roomRef?.name ?? appointment.room,
          patientId: appointment.patientId,
          patientName: appointment.patient.name,
          species: appointment.patient.species,
          portraitHue: appointment.patient.portraitHue,
          photo: Boolean(appointment.patient.photoPath),
          ownerName: appointment.patient.client.fullName,
        }))}
      />
    </div>
  );
}

export default function WaitingPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <WaitingBody />
    </Suspense>
  );
}
