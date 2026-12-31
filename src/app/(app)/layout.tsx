import { Suspense } from "react";
import { requireClinicUser, userCan } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { PageTransition } from "@/components/page-transition";
import { Skeleton } from "@/components/ui/skeleton";

async function AuthedShell({ children }: { children: React.ReactNode }) {
  const user = await requireClinicUser();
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
  ].filter((href): href is string => Boolean(href));
  return (
    <AppShell user={user} allowedHrefs={allowed}>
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
