import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { speciesLabel } from "@/lib/labels";
import { formatDateTime } from "@/lib/format";
import { BrandMark } from "@/components/brand-mark";
import { PetPortrait } from "@/components/pet-portrait";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function PortalBody() {
  const user = await requireUser();
  if (user.role !== "PET_OWNER" || !user.clinicId || !user.clientId) redirect("/paneli");

  const [patients, appointments] = await Promise.all([
    prisma.patient.findMany({
      where: { clinicId: user.clinicId, clientId: user.clientId },
      orderBy: { name: "asc" },
    }),
    prisma.appointment.findMany({
      where: { clinicId: user.clinicId, patient: { clientId: user.clientId }, startsAt: { gte: new Date() } },
      include: { patient: true },
      orderBy: { startsAt: "asc" },
      take: 5,
    }),
  ]);

  return (
    <main className="mx-auto min-h-screen max-w-lg space-y-5 bg-background px-4 py-6">
      <BrandMark />
      <div>
        <p className="text-sm text-muted-foreground">Mirë se erdhe</p>
        <h1 className="text-2xl font-semibold">{user.fullName}</h1>
        <p className="text-sm text-muted-foreground">{user.clinicName}</p>
      </div>
      {appointments[0] && (
        <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Takimi i radhës: {appointments[0].patient.name} · {formatDateTime(appointments[0].startsAt)}
        </div>
      )}
      <div className="space-y-3">
        {patients.length === 0 && <p className="text-sm text-muted-foreground">Nuk ke kafshë të lidhura me këtë llogari.</p>}
        {patients.map((patient) => (
          <Link key={patient.id} href={`/portali/${patient.id}`}>
            <Card className="border-0 shadow-sm">
              <CardContent className="flex items-center gap-3 pt-5">
                <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} />
                <div>
                  <p className="font-medium">{patient.name}</p>
                  <p className="text-sm text-muted-foreground">{speciesLabel[patient.species]} · {patient.breed}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <Link href="/cilesimet-llogarise" className="text-sm text-primary">Sesionet dhe 2FA</Link>
    </main>
  );
}

export default function PortalPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-80" />}>
      <PortalBody />
    </Suspense>
  );
}
