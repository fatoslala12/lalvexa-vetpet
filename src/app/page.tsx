import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, homePath } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";
import { BrandMark } from "@/components/brand-mark";

async function LoginGate() {
  const user = await getSessionUser();
  if (user) redirect(homePath(user));
  return <LoginForm />;
}

export default function LoginPage() {

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <section className="login-stage relative hidden px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between">
        <span className="login-orb login-orb-a" />
        <span className="login-orb login-orb-b" />
        <div className="relative">
          <BrandMark stacked className="w-28 rounded-2xl bg-white p-2 shadow-lg" />
          <h2 className="mt-5 max-w-lg text-4xl font-semibold tracking-tight">
            Teknologji për një kujdes më të mirë.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-slate-300">
            Panel i ndërtuar për stafin veteriner: takimet e ditës, pacientët e shtruar dhe të ardhurat në lekë, në një vend.
          </p>
        </div>
        <div className="relative grid max-w-lg grid-cols-3 gap-2">
          {[
            ["Sot", "Takimet"],
            ["ALL", "Faturat"],
            ["24 orë", "Orari"],
          ].map(([value, label]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-white/8 p-3 backdrop-blur">
              <p className="text-lg font-semibold">{value}</p>
              <p className="text-xs text-slate-300">{label}</p>
            </div>
          ))}
        </div>
        <p className="relative text-xs text-slate-400">LalVexa VetPet · Tiranë</p>
      </section>
      <section className="login-side flex items-start justify-center px-4 py-5 sm:items-center sm:py-8">
        <div className="w-full max-w-md">
          <div className="mb-4 flex items-center gap-3 lg:hidden">
            <BrandMark stacked className="w-14 rounded-2xl bg-white p-1.5 shadow-sm" />
            <div>
              <p className="text-sm font-semibold">LalVexa VetPet</p>
              <p className="text-xs text-muted-foreground">Teknologji për një kujdes më të mirë.</p>
            </div>
          </div>
          <Suspense fallback={<div className="h-80 w-full animate-pulse rounded-3xl bg-muted" />}>
            <LoginGate />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
