import Link from "next/link";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";
import { surgeryStatusLabel } from "@/lib/advanced";
import { Denied } from "@/components/denied";
import { SurgeryForm } from "@/components/advanced-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function Body() {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user || !isClinicalStaff(user)) return <Denied />;
  const [surgeries, patients, surgeons, team, rooms] = await Promise.all([
    prisma.surgery.findMany({ where: { clinicId: user.clinicId }, include: { patient: true, surgeon: true, room: true }, orderBy: { plannedAt: "desc" }, take: 40 }),
    prisma.patient.findMany({ where: { clinicId: user.clinicId, status: { not: "DECEASED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { clinicId: user.clinicId, active: true, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } }, select: { id: true, fullName: true } }),
    prisma.user.findMany({ where: { clinicId: user.clinicId, active: true, role: { in: ["VET", "VET_ASSISTANT", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } }, select: { id: true, fullName: true } }),
    prisma.room.findMany({ where: { clinicId: user.clinicId, active: true }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Kirurgjia</h1>
        <p className="text-sm text-muted-foreground">Planifikimi, ekipi, salla dhe dokumentimi i ndërhyrjes.</p>
      </div>
      {canWriteClinical(user) && patients.length > 0 && (
        <SurgeryForm
          patients={patients}
          surgeons={surgeons.map((item) => ({ id: item.id, name: item.fullName }))}
          team={team.map((item) => ({ id: item.id, name: item.fullName }))}
          rooms={rooms}
        />
      )}
      <Card className="border-0 shadow-sm">
        <CardContent className="space-y-2 pt-4">
          {surgeries.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka ndërhyrje të planifikuara.</p>}
          {surgeries.map((item) => (
            <Link key={item.id} href={`/kirurgjia/${item.id}`} className="block rounded-2xl bg-muted/50 px-3 py-3 text-sm">
              <p className="font-medium">{item.patient.name} · {item.procedureName}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(item.plannedAt)} · {item.surgeon.fullName} · {item.room?.name ?? "Pa sallë"} · {surgeryStatusLabel[item.status]}</p>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SurgeryPage() {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Body /></Suspense>;
}
