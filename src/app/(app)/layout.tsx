import { Suspense } from "react";
import { requireClinicUser, userCan } from "@/lib/auth";
import { hrefAllowedByModules, parseModules } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { PageTransition } from "@/components/page-transition";
import { Skeleton } from "@/components/ui/skeleton";

async function AuthedShell({ children }: { children: React.ReactNode }) {
  const user = await requireClinicUser();
  const branches = await prisma.branch.findMany({
    where: { clinicId: user.clinicId, active: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const allowed = [
    "/paneli",
    "/njoftimet",
    userCan(user, "tasks", "VIEW") ? "/detyrat" : null,
    userCan(user, "patients", "VIEW") || userCan(user, "clinical_records", "VIEW") ? "/asistenti" : null,
    userCan(user, "appointments", "VIEW") ? "/takimet" : null,
    userCan(user, "appointments", "VIEW") ? "/pritja" : null,
    userCan(user, "patients", "VIEW") ? "/pacientet" : null,
    userCan(user, "clients", "VIEW") ? "/klientet" : null,
    userCan(user, "clinical_records", "VIEW") ? "/vizitat" : null,
    userCan(user, "clinical_records", "VIEW") ? "/vaksinat" : null,
    userCan(user, "clinical_records", "VIEW") ? "/kirurgjia" : null,
    userCan(user, "clinical_records", "VIEW") ? "/hospitalizimi" : null,
    userCan(user, "lab", "VIEW") ? "/laboratori" : null,
    userCan(user, "clinical_records", "VIEW") ? "/imazheria" : null,
    userCan(user, "pharmacy", "VIEW") ? "/farmacia" : null,
    userCan(user, "pharmacy", "VIEW") ? "/petshop" : null,
    userCan(user, "invoices", "VIEW") ? "/faturat" : null,
    userCan(user, "reports", "VIEW") ? "/raportet" : null,
    userCan(user, "audit", "VIEW") ? "/auditi" : null,
    "/cilesimet",
    userCan(user, "staff", "VIEW") ? "/cilesimet#personeli" : null,
  ].filter((href): href is string => typeof href === "string" && hrefAllowedByModules(href, parseModules(user.modules)));
  return (
    <AppShell
      user={user}
      allowedHrefs={allowed}
      branches={branches}
      actions={{
        patients: userCan(user, "patients", "CREATE"),
        appointments: userCan(user, "appointments", "CREATE"),
        invoices: userCan(user, "invoices", "VIEW"),
        pharmacy: userCan(user, "pharmacy", "VIEW"),
        visits: userCan(user, "clinical_records", "VIEW"),
      }}
    >
      <PageTransition>{children}</PageTransition>
    </AppShell>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 p-6">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <AuthedShell>{children}</AuthedShell>
    </Suspense>
  );
}
