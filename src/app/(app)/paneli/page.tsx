import { Suspense } from "react";
import { requireClinicUser } from "@/lib/auth";
import { getSmartDashboard } from "@/lib/smart-dashboard";
import { SmartDashboard } from "@/components/smart-dashboard";
import { Skeleton } from "@/components/ui/skeleton";

async function DashboardBody() {
  const user = await requireClinicUser();
  const data = await getSmartDashboard(user.clinicId, user.role);
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{user.clinicName} · {user.clinicCity}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Paneli sipas rolit</h1>
        <p className="text-sm text-muted-foreground">Treguesit llogariten nga të dhënat e klinikës.</p>
      </div>
      <SmartDashboard initial={data} />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] w-full" />}>
      <DashboardBody />
    </Suspense>
  );
}
