import { Suspense } from "react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { Denied } from "@/components/denied";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function VisitsBody() {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const visits = await prisma.visit.findMany({
    where: { clinicId: user.clinicId },
    include: { patient: true, vet: true },
    orderBy: { visitedAt: "desc" },
    take: 30,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vizitat</h1>
        <p className="text-sm text-muted-foreground">Kartelat klinike të {user.clinicName}</p>
      </div>
      <Card className="border-0 shadow-sm">
        <CardContent className="space-y-3 pt-4">
          {visits.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nuk ka vizita të regjistruara.</p>}
          {visits.map((visit) => (
            <Link key={visit.id} href={`/pacientet/${visit.patientId}`} className="block rounded-2xl bg-muted/50 px-3 py-3">
              <p className="text-sm font-medium">{visit.patient.name} · {formatDateTime(visit.visitedAt)}</p>
              <p className="text-xs text-muted-foreground">{visit.vet.fullName} · {visit.diagnosis}</p>
            </Link>
          ))}
        </CardContent>
      </Card>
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
