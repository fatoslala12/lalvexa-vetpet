import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { PortalShell } from "@/components/portal-shell";
import { Skeleton } from "@/components/ui/skeleton";

async function OwnerShell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role !== "PET_OWNER" || !user.clinicId || !user.clientId) redirect("/paneli");
  return <PortalShell clinicName={user.clinicName}>{children}</PortalShell>;
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-80" />}>
      <OwnerShell>{children}</OwnerShell>
    </Suspense>
  );
}
