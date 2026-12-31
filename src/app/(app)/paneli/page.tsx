import { Suspense } from "react";
import { requireClinicUser } from "@/lib/auth";
import { getSmartDashboard } from "@/lib/smart-dashboard";
import { SmartDashboard } from "@/components/smart-dashboard";
import { Skeleton } from "@/components/ui/skeleton";

async function DashboardBody({ searchParams }: { searchParams: Promise<{ branchId?: string; days?: string }> }) {
  const user = await requireClinicUser();
  const params = await searchParams;
  const days = params.days === "7" || params.days === "90" ? Number(params.days) : 30;
  const data = await getSmartDashboard(user.clinicId, user.role, { userId: user.id, branchId: params.branchId, days });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{user.clinicName} · {user.clinicCity}</p>
          <h1 className="page-title">Paneli</h1>
        </div>
        <p className="text-xs text-muted-foreground">Treguesit llogariten nga të dhënat e klinikës.</p>
      </div>
      <SmartDashboard initial={data} branchId={params.branchId} />
    </div>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ branchId?: string; days?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] w-full" />}>
      <DashboardBody searchParams={searchParams} />
    </Suspense>
  );
}
