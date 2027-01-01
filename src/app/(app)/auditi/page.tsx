import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { describeAuditLogs } from "@/lib/activity-detail";
import { Denied } from "@/components/denied";
import { AuditRegister } from "@/components/audit-register";
import { Skeleton } from "@/components/ui/skeleton";

async function AuditBody() {
  const user = await requireAccess("audit", "VIEW");
  if (!user) return <Denied />;
  const logs = await prisma.auditLog.findMany({
    where: { clinicId: user.clinicId },
    include: { actor: { select: { fullName: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
  const events = await describeAuditLogs(user.clinicId, logs);

  return (
    <div className="space-y-4">
      <div className="surface-card p-4">
        <p className="text-xs tracking-[0.16em] text-primary uppercase">Gjurmë e plotë</p>
        <h1 className="page-title mt-1">Regjistri i auditimit</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Çdo hyrje tregon kush veproi, rolin, modulin, dokumentin, orën dhe adresën IP në {user.clinicName}.
        </p>
      </div>
      <AuditRegister events={events} />
    </div>
  );
}

export default function AuditPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <AuditBody />
    </Suspense>
  );
}
