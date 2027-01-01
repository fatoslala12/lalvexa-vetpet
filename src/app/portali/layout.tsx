import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { PortalShell } from "@/components/portal-shell";
import { Skeleton } from "@/components/ui/skeleton";

async function OwnerShell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role !== "PET_OWNER" || !user.clinicId || !user.clientId) redirect("/paneli");
  if (!user.modules.includes("portal")) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <div className="surface-card p-5">
          <h1 className="text-lg font-semibold">Portali nuk është aktiv</h1>
          <p className="mt-2 text-sm text-muted-foreground">Klinika nuk e ka të aktivizuar portalin e pronarit. Kontakto klinikën për qasje.</p>
        </div>
      </main>
    );
  }
  return <PortalShell clinicName={user.clinicName}>{children}</PortalShell>;
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-80" />}>
      <OwnerShell>{children}</OwnerShell>
    </Suspense>
  );
}
