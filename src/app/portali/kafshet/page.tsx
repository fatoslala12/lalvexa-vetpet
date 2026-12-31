import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { speciesLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { Skeleton } from "@/components/ui/skeleton";

async function Pets() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const patients = await prisma.patient.findMany({
    where: { clinicId: user.clinicId, clientId: user.clientId },
    orderBy: { name: "asc" },
  });
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Kafshët e mia</h1>
      {patients.length === 0 && <p className="text-sm text-[#5d6b64]">Nuk ke kafshë të lidhura me këtë llogari.</p>}
      {patients.map((patient) => (
        <Link key={patient.id} href={`/portali/kafshet/${patient.id}`} className="flex items-center gap-3 rounded-3xl bg-white p-3 shadow-sm">
          <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} />
          <div>
            <p className="font-medium">{patient.name}</p>
            <p className="text-sm text-[#5d6b64]">{speciesLabel[patient.species]} · {patient.breed}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function PetsPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Pets /></Suspense>;
}
