import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canWriteClinical } from "@/lib/clinical";
import { Denied } from "@/components/denied";
import { AdmitForm, CageForm, HospitalBoard } from "@/components/advanced-actions";
import { Skeleton } from "@/components/ui/skeleton";

async function Body() {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const [stays, cages, rooms, patients] = await Promise.all([
    prisma.hospitalization.findMany({ where: { clinicId: user.clinicId }, include: { patient: true, cage: true }, orderBy: { admittedAt: "desc" }, take: 80 }),
    prisma.cage.findMany({ where: { clinicId: user.clinicId, active: true }, include: { room: true, stays: { where: { status: { not: "DISCHARGED" } } } } }),
    prisma.room.findMany({
      where: { clinicId: user.clinicId, active: true },
      select: { id: true, name: true, capacity: true, cages: { select: { stays: { where: { status: { not: "DISCHARGED" } }, select: { id: true } } } } },
    }),
    prisma.patient.findMany({ where: { clinicId: user.clinicId, status: { not: "DECEASED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Hospitalizimi</h1>
        <p className="text-sm text-muted-foreground">Pranimet, kafazet, kapaciteti dhe rrjedha deri në dalje.</p>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Kafazet</p>
        <div className="grid gap-2 text-sm md:grid-cols-3">
          {cages.map((cage) => (
            <p key={cage.id} className="rounded-xl bg-muted/50 px-3 py-2">{cage.name} · {cage.room?.name ?? "Pa dhomë"} · {cage.stays.length} nga {cage.capacity} vende</p>
          ))}
        </div>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Dhomat</p>
        <div className="grid gap-2 text-sm md:grid-cols-3">
          {rooms.map((room) => {
            const occupied = room.cages.reduce((sum, cage) => sum + cage.stays.length, 0);
            return <p key={room.id} className="rounded-xl border px-3 py-2 text-muted-foreground">{room.name} · {occupied} nga {room.capacity} vende</p>;
          })}
        </div>
      </div>
      {canWriteClinical(user) && (
        <>
          <CageForm rooms={rooms} />
          {patients.length > 0 && <AdmitForm patients={patients} cages={cages.map((cage) => ({ id: cage.id, name: cage.name }))} />}
        </>
      )}
      <HospitalBoard stays={stays.map((stay) => ({ id: stay.id, status: stay.status, patient: stay.patient.name, reason: stay.reason, cage: stay.cage?.name ?? "Pa kafaz" }))} />
    </div>
  );
}

export default function HospitalPage() {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Body /></Suspense>;
}
