import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { speciesLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { Skeleton } from "@/components/ui/skeleton";

async function DigitalCard({ id }: { id: string }) {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) notFound();
  const patient = await prisma.patient.findFirst({
    where: { id, clinicId: user.clinicId, clientId: user.clientId },
    include: { vaccinations: { orderBy: { administeredAt: "desc" }, take: 1 } },
  });
  if (!patient) notFound();
  const base = process.env.APP_URL ?? "";
  const qr = await QRCode.toDataURL(`${base}/kafsha/${patient.qrToken}`, { margin: 1, width: 180 });

  return (
    <div className="space-y-4">
      <Link href={`/portali/kafshet/${patient.id}`} className="text-sm text-[#1f6b5c]">Kthehu te kartela</Link>
      <article className="rounded-[32px] bg-[#1f6b5c] p-5 text-white shadow-sm">
        <p className="text-xs uppercase tracking-[0.18em] text-white/70">Karta digjitale</p>
        <div className="mt-4 flex items-center gap-3">
          <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} size={72} />
          <div>
            <h1 className="text-2xl font-semibold">{patient.name}</h1>
            <p className="text-sm text-white/80">{speciesLabel[patient.species]} · {patient.breed}</p>
          </div>
        </div>
        <dl className="mt-4 space-y-1 text-sm">
          <div>Kodi: {patient.patientCode}</div>
          {patient.microchip && <div>Mikroçipi: {patient.microchip}</div>}
          {patient.passportNumber && <div>Pasaporta: {patient.passportNumber}</div>}
          {patient.vaccinations[0] && <div>Vaksina e fundit: {patient.vaccinations[0].vaccineType} · {formatDate(patient.vaccinations[0].administeredAt)}</div>}
        </dl>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt={`QR i ${patient.name}`} className="mt-4 rounded-2xl bg-white p-2" />
        <p className="mt-2 text-xs text-white/70">QR publik tregon vetëm informacionin e autorizuar.</p>
      </article>
    </div>
  );
}

async function CardGate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) notFound();
  const owned = await prisma.patient.findFirst({
    where: { id, clinicId: user.clinicId, clientId: user.clientId },
    select: { id: true },
  });
  if (!owned) notFound();
  return <DigitalCard id={id} />;
}

export default function CardPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><CardGate params={params} /></Suspense>;
}
