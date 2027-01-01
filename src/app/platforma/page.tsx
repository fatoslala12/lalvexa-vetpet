import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Activity, Building2, CreditCard, HardDrive, Users } from "lucide-react";
import { requireUser, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PlatformConsole } from "@/components/platform-console";
import { PlatformHeader } from "@/components/platform-header";
import { Skeleton } from "@/components/ui/skeleton";
import { parseModules } from "@/lib/plans";
import { clinicStorageBytes, formatStorage } from "@/lib/storage-usage";

async function PlatformBody() {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN" || !userCan(user, "platform_clinics", "VIEW")) redirect("/paneli");

  const [clinics, plans, dbOk] = await Promise.all([
    prisma.clinic.findMany({
      orderBy: { name: "asc" },
      include: {
        subscription: true,
        _count: { select: { branches: true, users: true } },
      },
    }),
    prisma.planDefinition.findMany(),
    prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
  ]);

  const planOrder = ["basic", "professional", "enterprise"];
  plans.sort((left, right) => planOrder.indexOf(left.code) - planOrder.indexOf(right.code));
  const storage = await Promise.all(clinics.map(async (clinic) => [clinic.id, await clinicStorageBytes(clinic.id)] as const));
  const storageByClinic = new Map(storage);
  const active = clinics.filter((clinic) => clinic.active && clinic.subscription?.status === "ACTIVE").length;
  const trial = clinics.filter((clinic) => clinic.subscription?.status === "TRIAL").length;
  const users = clinics.reduce((sum, clinic) => sum + clinic._count.users, 0);
  const used = storage.reduce((sum, item) => sum + item[1], 0);

  const stats = [
    { icon: Building2, value: String(clinics.length), label: "Klinika", hint: `${clinics.filter((clinic) => clinic.active).length} të aktivizuara` },
    { icon: CreditCard, value: String(active), label: "Abonime aktive", hint: `${trial} në provë` },
    { icon: Users, value: String(users), label: "Përdorues", hint: "Në të gjitha klinikat" },
    { icon: dbOk ? Activity : HardDrive, value: dbOk ? "Në punë" : "Gabim", label: "Sistemi", hint: formatStorage(used) },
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
              Klinikat, planet, modulet, afatet dhe hapësira e ruajtjes. Kartelat klinike nuk hapen nga ky panel.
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

        <PlatformConsole
          plans={plans.map((plan) => ({
            code: plan.code,
            name: plan.name,
            maxUsers: plan.maxUsers,
            maxBranches: plan.maxBranches,
            storageMb: plan.storageMb,
            modules: parseModules(plan.modules),
          }))}
          clinics={clinics.map((clinic) => ({
            id: clinic.id,
            name: clinic.name,
            active: clinic.active,
            users: clinic._count.users,
            storage: formatStorage(storageByClinic.get(clinic.id) ?? 0),
            modules: parseModules(clinic.modules),
            plan: clinic.subscription?.plan ?? "—",
            status: clinic.subscription?.status ?? null,
            seats: clinic.subscription?.seats ?? null,
            renewsAt: clinic.subscription?.renewsAt?.toISOString() ?? null,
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
