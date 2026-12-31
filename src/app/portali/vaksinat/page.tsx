import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";

async function Vaccines() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const [done, plan] = await Promise.all([
    prisma.vaccination.findMany({
      where: { clinicId: user.clinicId, patient: { clientId: user.clientId } },
      include: { patient: true },
      orderBy: { administeredAt: "desc" },
    }),
    prisma.vaccinePlanItem.findMany({
      where: { clinicId: user.clinicId, patient: { clientId: user.clientId }, status: "APPROVED" },
      include: { patient: true },
      orderBy: { dueAt: "asc" },
    }),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Kalendari i vaksinave</h1>
      <section className="rounded-[28px] bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Të planifikuara</h2>
        {plan.length === 0 && <p className="mt-2 text-sm text-[#5d6b64]">Nuk ka vaksina të miratuara në kalendar.</p>}
        {plan.map((item) => <p key={item.id} className="mt-2 text-sm">{item.patient.name} · {item.vaccineType} · {formatDate(item.dueAt)}</p>)}
      </section>
      <section className="rounded-[28px] bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Të kryera</h2>
        {done.length === 0 && <p className="mt-2 text-sm text-[#5d6b64]">Nuk ka vaksina të regjistruara.</p>}
        {done.map((item) => (
          <p key={item.id} className="mt-2 text-sm">
            {item.patient.name} · {item.vaccineType} · {formatDate(item.administeredAt)}
            {item.nextDoseAt ? ` · rapeli ${formatDate(item.nextDoseAt)}` : ""}
          </p>
        ))}
      </section>
    </div>
  );
}

export default function VaccinesPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Vaccines /></Suspense>;
}
