import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { speciesLabel } from "@/lib/labels";
import { formatDate } from "@/lib/format";
import { BrandMark } from "@/components/brand-mark";
import { Skeleton } from "@/components/ui/skeleton";

async function PublicPet({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const patient = await prisma.patient.findUnique({
    where: { qrToken: token },
    include: {
      client: true,
      clinic: { select: { active: true } },
      records: { where: { deletedAt: null, kind: "VACCINE" }, orderBy: { occurredAt: "desc" }, take: 8 },
    },
  });
  if (!patient || !patient.clinic.active) notFound();

  return (
    <main className="mx-auto min-h-screen max-w-lg space-y-4 px-4 py-8">
      <BrandMark />
      <h1 className="text-2xl font-semibold">{patient.sharePublicName ? patient.name : "Profil i kufizuar"}</h1>
      <p className="text-sm text-muted-foreground">Ky profil tregon vetëm informacionin e autorizuar nga pronari. Kartela e plotë kërkon hyrje në sistem.</p>
      {patient.sharePublicSpecies && <p>Lloji: {patient.speciesName ?? speciesLabel[patient.species]}</p>}
      {patient.sharePublicVaccines && (
        <div className="space-y-1 text-sm">
          <p className="font-medium">Vaksinat</p>
          {patient.records.length === 0 && <p className="text-muted-foreground">Nuk ka vaksina të publikuara.</p>}
          {patient.records.map((record) => <p key={record.id}>{record.title} · {formatDate(record.occurredAt)}</p>)}
        </div>
      )}
      {patient.sharePublicContact && <p>Kontakt: {patient.client.phone}</p>}
      <Link href="/" className="inline-flex text-sm text-primary">Hyr për kartelën e plotë</Link>
    </main>
  );
}

export default function PublicPetPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-64" />}>
      <PublicPet params={params} />
    </Suspense>
  );
}
