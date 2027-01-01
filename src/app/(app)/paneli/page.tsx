import { Suspense } from "react";
import { requireClinicUser, userCan } from "@/lib/auth";
import { roleLabel } from "@/lib/labels";
import { getSmartDashboard } from "@/lib/smart-dashboard";
import { SmartDashboard } from "@/components/smart-dashboard";
import { Skeleton } from "@/components/ui/skeleton";

async function DashboardBody({ searchParams }: { searchParams: Promise<{ branchId?: string; days?: string }> }) {
  const user = await requireClinicUser();
  const params = await searchParams;
  const days = params.days === "7" || params.days === "90" ? Number(params.days) : 30;
  const data = await getSmartDashboard(user.clinicId, user.role, { userId: user.id, branchId: params.branchId, days });
  const shortName = user.fullName.replace(/^Dr\.\s*/i, "").split(" ")[0] ?? user.fullName;
  return (
    <div className="space-y-3">
      <section className="login-stage relative overflow-hidden rounded-[24px] px-4 py-4 text-white sm:px-5">
        <span className="login-orb login-orb-a" />
        <span className="login-orb login-orb-b" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.16em] text-teal-200 uppercase">{user.clinicName} · {user.clinicCity}</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Mirë se erdhe, {shortName}</h1>
            <p className="mt-1 text-sm text-slate-300">
              {user.role === "CLINIC_ADMIN" ? "Paneli i administratorit. Treguesit vijnë nga të dhënat e klinikës." : "Treguesit vijnë nga të dhënat e klinikës."}
            </p>
          </div>
          <p className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs text-slate-200">{roleLabel[user.role]}</p>
        </div>
      </section>
      <SmartDashboard initial={{ ...data, auditHref: userCan(user, "audit", "VIEW") ? "/auditi" : undefined }} branchId={params.branchId} />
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
