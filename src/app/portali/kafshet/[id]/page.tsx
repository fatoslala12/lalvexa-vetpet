import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime } from "@/lib/format";
import { speciesLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { UploadForms } from "@/components/portal-forms";
import { Skeleton } from "@/components/ui/skeleton";

async function PetCard({ id }: { id: string }) {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) notFound();
  const patient = await prisma.patient.findFirst({
    where: { id, clinicId: user.clinicId, clientId: user.clientId },
    include: {
      visits: { where: { status: "FINALIZED" }, orderBy: { visitedAt: "desc" }, take: 8 },
      vaccinations: { orderBy: { administeredAt: "desc" }, take: 6 },
    },
  });
  if (!patient) notFound();

  const links = [
    ["Vaksinat", "/portali/vaksinat"],
    ["Vizitat", `/portali/kafshet/${patient.id}#vizitat`],
    ["Trajtimet", `/portali/kafshet/${patient.id}#trajtimet`],
    ["Dokumentet", "/portali/dokumentet"],
    ["Pagesat", "/portali/faturat"],
    ["Karta digjitale", `/portali/karta/${patient.id}`],
    ["Recetat", "/portali/recetat"],
  ];

  return (
    <div className="space-y-4">
      <Link href="/portali/kafshet" className="text-sm text-[#1f6b5c]">Kthehu</Link>
      <div className="overflow-hidden rounded-[28px] bg-white shadow-sm">
        <div className="flex h-44 items-center justify-center bg-[#f3e6d4]">
          {patient.photoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/patients/${patient.id}/photo`} alt={patient.name} className="h-full w-full object-cover" />
          ) : (
            <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} size={112} />
          )}
        </div>
        <div className="px-4 py-3">
          <h1 className="text-2xl font-semibold">{patient.name}</h1>
          <p className="text-sm text-[#5d6b64]">{speciesLabel[patient.species]} · {patient.breed}</p>
        </div>
      </div>

      <section className="rounded-[28px] bg-white shadow-sm">
        <h2 className="px-4 pt-4 font-semibold">Kartela shëndetësore</h2>
        {links.map(([label, href]) => (
          <Link key={label} href={href} className="flex items-center justify-between border-t border-[#f0e6d8] px-4 py-3 text-sm">
            {label}
            <span aria-hidden>›</span>
          </Link>
        ))}
      </section>

      <section id="vizitat" className="rounded-[28px] bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Vizitat e finalizuara</h2>
        {patient.visits.length === 0 && <p className="mt-2 text-sm text-[#5d6b64]">Nuk ka vizita të publikuara.</p>}
        {patient.visits.map((visit) => (
          <p key={visit.id} className="mt-2 text-sm">{formatDateTime(visit.visitedAt)} · {visit.diagnosis || "Pa diagnozë të shënuar"}</p>
        ))}
      </section>

      <section id="trajtimet" className="rounded-[28px] bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Trajtimet</h2>
        {patient.visits.filter((visit) => visit.treatment).length === 0 && <p className="mt-2 text-sm text-[#5d6b64]">Nuk ka trajtime të publikuara.</p>}
        {patient.visits.filter((visit) => visit.treatment).map((visit) => (
          <p key={visit.id} className="mt-2 text-sm">{formatDate(visit.visitedAt)} · {visit.treatment}</p>
        ))}
      </section>

      <UploadForms patientId={patient.id} />
    </div>
  );
}

async function PetGate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) notFound();
  const owned = await prisma.patient.findFirst({
    where: { id, clinicId: user.clinicId, clientId: user.clientId },
    select: { id: true },
  });
  if (!owned) notFound();
  return <PetCard id={id} />;
}

export default function PetPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><PetGate params={params} /></Suspense>;
}
