import { Suspense } from "react";
import { ForgotForm } from "@/components/recovery-forms";

export default function ForgotPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Suspense>
        <ForgotForm />
      </Suspense>
    </main>
  );
}
