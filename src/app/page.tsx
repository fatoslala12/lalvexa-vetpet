import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

async function LoginGate() {
  const user = await getSessionUser();
  if (user) redirect("/paneli");
  return <LoginForm />;
}

export default function LoginPage() {

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <section className="relative hidden overflow-hidden bg-[#132238] px-12 py-16 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <p className="text-sm tracking-[0.2em] text-teal-200 uppercase">VetLuna</p>
          <h2 className="mt-6 max-w-lg text-4xl font-semibold tracking-tight">
            Klinika jote, e qartë nga pritja deri te fatura.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">
            Panel i ndërtuar për stafin veteriner: takimet e ditës, pacientët e shtruar dhe të ardhurat në lekë, në një vend.
          </p>
        </div>
        <div className="grid max-w-lg grid-cols-3 gap-3">
          {[
            ["Sot", "Takimet"],
            ["ALL", "Faturat"],
            ["24 orë", "Orari"],
          ].map(([value, label]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-lg font-semibold">{value}</p>
              <p className="text-xs text-slate-300">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400">Powered by LalVexa · Tiranë</p>
      </section>
      <section className="flex items-center justify-center px-4 py-10">
        <Suspense fallback={<div className="h-80 w-full max-w-md animate-pulse rounded-3xl bg-muted" />}>
          <LoginGate />
        </Suspense>
      </section>
    </main>
  );
}
