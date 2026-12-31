import { Suspense } from "react";
import Link from "next/link";
import { requireAccess, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { Denied } from "@/components/denied";
import { NewVisitForm } from "@/components/clinical-actions";
import { visitStatusLabel, canWriteClinical } from "@/lib/clinical";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function VisitsBody() {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const [visits, patients] = await Promise.all([
    prisma.visit.findMany({
      where: { clinicId: user.clinicId },
      include: { patient: true, vet: true },
      orderBy: { visitedAt: "desc" },
      take: 40,
    }),
    prisma.patient.findMany({
      where: { clinicId: user.clinicId, status: { not: "DECEASED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vizitat mjekësore</h1>
        <p className="text-sm text-muted-foreground">Draftet ruhen automatikisht. Vizitat e finalizuara korrigjohen me shtesa.</p>
      </div>
      {canWriteClinical(user) && patients.length > 0 && <NewVisitForm patients={patients} />}
      <Card className="border-0 shadow-sm">
        <CardContent className="space-y-3 pt-4">
          {visits.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nuk ka vizita të regjistruara.</p>}
          {visits.map((visit) => (
            <Link key={visit.id} href={`/vizitat/${visit.id}`} className="block rounded-2xl bg-muted/50 px-3 py-3">
              <p className="text-sm font-medium">{visit.patient.name} · {visit.visitType} · {visitStatusLabel[visit.status]}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(visit.visitedAt)} · {visit.vet.fullName} · {visit.complaint}</p>
            </Link>
          ))}
        </CardContent>
      </Card>
      {userCan(user, "clinical_records", "VIEW") && (
        <Link href="/vaksinat" className="text-sm text-primary">Hap Qendrën e vaksinimit</Link>
      )}
    </div>
  );
}

export default function VisitsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <VisitsBody />
    </Suspense>
  );
}
