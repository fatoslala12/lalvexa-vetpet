import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Denied } from "@/components/denied";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function LabBody() {
  const user = await requireAccess("lab", "VIEW");
  if (!user) return <Denied />;
  const patients = await prisma.patient.findMany({
    where: { clinicId: user.clinicId, status: { not: "DECEASED" } },
    orderBy: { name: "asc" },
    take: 12,
    select: { id: true, name: true, breed: true },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Laboratori</h1>
        <p className="text-sm text-muted-foreground">Mostrat dhe analizat e {user.clinicName}</p>
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Pacientë për analiza</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {patients.map((patient) => <p key={patient.id}>{patient.name} · {patient.breed}</p>)}
        </CardContent>
      </Card>
    </div>
  );
}

export default function LabPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <LabBody />
    </Suspense>
  );
}
