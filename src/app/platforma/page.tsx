import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Building2, CreditCard, ShieldCheck, Users } from "lucide-react";
import { requireUser, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PlatformConsole } from "@/components/platform-console";
import { PlatformHeader } from "@/components/platform-header";
import { Skeleton } from "@/components/ui/skeleton";

const statusLabel: Record<string, string> = {
  TRIAL: "Provë",
  ACTIVE: "Aktive",
  PAST_DUE: "E vonuar",
  CANCELLED: "E anuluar",
};

function formatDate(value: Date | null | undefined) {
  if (!value) return "Pa datë rinovimi";
  return new Intl.DateTimeFormat("sq-AL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Tirane",
  }).format(value);
}

async function PlatformBody() {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN" || !userCan(user, "platform_clinics", "VIEW")) redirect("/paneli");

  const clinics = await prisma.clinic.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      city: true,
      nipt: true,
      email: true,
      subscription: true,
      _count: { select: { branches: true, users: true } },
    },
  });

  const active = clinics.filter((clinic) => clinic.subscription?.status === "ACTIVE").length;
  const trial = clinics.filter((clinic) => clinic.subscription?.status === "TRIAL").length;
  const users = clinics.reduce((sum, clinic) => sum + clinic._count.users, 0);
  const branches = clinics.reduce((sum, clinic) => sum + clinic._count.branches, 0);

  const stats = [
    { icon: Building2, value: String(clinics.length), label: "Klinika", hint: `${branches} degë` },
    { icon: CreditCard, value: String(active), label: "Abonime aktive", hint: `${trial} në provë` },
    { icon: Users, value: String(users), label: "Përdorues", hint: "Në të gjitha klinikat" },
    { icon: ShieldCheck, value: "E mbyllur", label: "Kartelat klinike", hint: "Nuk hapen nga ky panel" },
  ];

  return (
    <div className="login-side min-h-screen">
      <PlatformHeader name={user.fullName} />
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5">
        <section className="login-stage relative overflow-hidden rounded-[28px] px-5 py-6 text-white sm:px-7">
          <span className="login-orb login-orb-a" />
          <span className="login-orb login-orb-b" />
          <div className="relative max-w-2xl">
            <p className="text-xs font-medium tracking-[0.18em] text-teal-200 uppercase">LalVexa VetPet</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Administrimi i platformës</h1>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Klinikat, konfigurimet dhe abonimet. Kartelat klinike nuk hapen nga ky panel.
            </p>
          </div>
          <div className="relative mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3 backdrop-blur">
                  <Icon className="size-4 text-teal-200" />
                  <p className="kpi-value mt-2 text-2xl font-semibold">{stat.value}</p>
                  <p className="text-sm text-white">{stat.label}</p>
                  <p className="text-xs text-slate-300">{stat.hint}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="reveal-stagger grid gap-3 md:grid-cols-2">
          {clinics.length === 0 && (
            <div className="surface-card px-4 py-8 text-center md:col-span-2">
              <p className="font-medium">Nuk ka ende klinika.</p>
              <p className="mt-1 text-sm text-muted-foreground">Krijo klinikën e parë nga formulari më poshtë.</p>
            </div>
          )}
          {clinics.map((clinic) => {
            const status = clinic.subscription?.status ?? null;
            const initial = clinic.name.trim().charAt(0).toUpperCase();
            return (
              <article key={clinic.id} className="surface-card p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#132238] text-lg font-semibold text-white">
                    {initial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-semibold tracking-tight">{clinic.name}</h2>
                        <p className="mt-0.5 text-sm text-muted-foreground">{clinic.city} · NIPT {clinic.nipt ?? "—"}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${status === "ACTIVE" ? "bg-[#e7f6f4] text-[#0d766e]" : "bg-amber-50 text-amber-800"}`}>
                        {status ? statusLabel[status] ?? status : "Pa plan"}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{clinic.email ?? "Pa email"}</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  <div className="rounded-xl bg-[#f4f8f8] px-3 py-2">
                    <p className="text-xs text-muted-foreground">Degë</p>
                    <p className="kpi-value font-semibold">{clinic._count.branches}</p>
                  </div>
                  <div className="rounded-xl bg-[#f4f8f8] px-3 py-2">
                    <p className="text-xs text-muted-foreground">Përdorues</p>
                    <p className="kpi-value font-semibold">{clinic._count.users}</p>
                  </div>
                  <div className="rounded-xl bg-[#f4f8f8] px-3 py-2">
                    <p className="text-xs text-muted-foreground">Plani</p>
                    <p className="truncate font-semibold">{clinic.subscription?.plan ?? "—"}</p>
                  </div>
                  <div className="rounded-xl bg-[#f4f8f8] px-3 py-2">
                    <p className="text-xs text-muted-foreground">Vende</p>
                    <p className="kpi-value font-semibold">{clinic.subscription?.seats ?? "—"}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{formatDate(clinic.subscription?.renewsAt)}</p>
              </article>
            );
          })}
        </section>

        <PlatformConsole
          clinics={clinics.map((clinic) => ({
            id: clinic.id,
            name: clinic.name,
            status: clinic.subscription?.status ?? null,
          }))}
        />
      </main>
    </div>
  );
}

export default function PlatformPage() {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-96" />}>
      <PlatformBody />
    </Suspense>
  );
}
