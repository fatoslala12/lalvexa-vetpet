import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { SecurityPanel } from "@/components/security-panel";
import { BrandMark } from "@/components/brand-mark";
import { Skeleton } from "@/components/ui/skeleton";

async function AccountBody() {
  const user = await requireUser();
  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <BrandMark />
      <h1 className="text-2xl font-semibold">Siguria e llogarisë</h1>
      <SecurityPanel totpEnabled={user.totpEnabled} />
    </main>
  );
}

export default function AccountSecurityPage() {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-64" />}>
      <AccountBody />
    </Suspense>
  );
}
