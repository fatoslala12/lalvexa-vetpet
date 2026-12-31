import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";

async function Prescriptions() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const prescriptions = await prisma.prescription.findMany({
    where: { clinicId: user.clinicId, status: "ISSUED", patient: { clientId: user.clientId } },
    include: { patient: true, items: true, vet: true },
    orderBy: { issuedAt: "desc" },
  });
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Recetat</h1>
      {prescriptions.length === 0 && <p className="text-sm text-[#5d6b64]">Veterineri nuk ka publikuar ende receta.</p>}
      {prescriptions.map((item) => (
        <article key={item.id} className="rounded-[28px] bg-white p-4 shadow-sm">
          <p className="font-medium">{item.patient.name} · {item.issuedAt ? formatDate(item.issuedAt) : ""}</p>
          <p className="text-sm text-[#5d6b64]">{item.vet.fullName}</p>
          {item.items.map((line) => <p key={line.id} className="mt-1 text-sm">{line.medication} · {line.dose} · {line.frequency}</p>)}
          <a className="mt-2 inline-block text-sm text-[#1f6b5c]" href={`/api/portal/prescriptions/${item.id}/pdf`}>Shkarko PDF</a>
        </article>
      ))}
    </div>
  );
}

export default function PrescriptionsPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Prescriptions /></Suspense>;
}
