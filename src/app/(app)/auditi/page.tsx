import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { auditActionText, auditResourceText } from "@/lib/audit-labels";
import { Denied } from "@/components/denied";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function AuditBody() {
  const user = await requireAccess("audit", "VIEW");
  if (!user) return <Denied />;
  const logs = await prisma.auditLog.findMany({
    where: { clinicId: user.clinicId },
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Regjistri i auditimit</h1>
        <p className="text-sm text-muted-foreground">Veprimet e fundit në {user.clinicName}</p>
      </div>
      <Card className="border-0 shadow-sm">
        <CardContent className="space-y-2 pt-4 text-sm">
          {logs.length === 0 && <p className="py-8 text-center text-muted-foreground">Nuk ka hyrje auditimi ende.</p>}
          {logs.map((log) => (
            <p key={log.id}>
              {formatDateTime(log.createdAt)} · {log.actor?.fullName ?? "Sistemi"} · {auditActionText(log.action)} · {auditResourceText(log.resource)}
            </p>
          ))}
        </CardContent>
      </Card>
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
