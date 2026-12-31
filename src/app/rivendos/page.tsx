import { Suspense } from "react";
import { ResetForm } from "@/components/recovery-forms";

export default function ResetPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Suspense>
        <ResetForm />
      </Suspense>
    </main>
  );
}
