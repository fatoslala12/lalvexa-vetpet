import { Suspense } from "react";
import { requireClinicUser, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { roleLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { SecurityPanel } from "@/components/security-panel";
import { ClinicSettingsForm } from "@/components/clinic-settings-form";
import { SpeciesForm } from "@/components/chart-actions";
import { StaffForm } from "@/components/staff-form";
import { ensureClinicSpecies } from "@/lib/chart";

async function SettingsBody() {
  const user = await requireClinicUser();
  const canViewClinic = userCan(user, "clinic_settings", "VIEW");
  const clinic = canViewClinic
    ? await prisma.clinic.findUnique({
        where: { id: user.clinicId },
        include: {
          branches: { orderBy: { name: "asc" } },
          rooms: { orderBy: { name: "asc" } },
          services: { orderBy: { name: "asc" } },
          templates: { orderBy: { name: "asc" } },
          speciesTypes: { where: { active: true }, orderBy: { name: "asc" } },
          users: {
            where: { role: { not: "PET_OWNER" } },
            orderBy: { fullName: "asc" },
            select: { id: true, fullName: true, email: true, role: true, active: true },
          },
        },
      })
    : null;

  if (clinic) {
    await ensureClinicSpecies(clinic.id);
    clinic.speciesTypes = await prisma.clinicSpecies.findMany({
      where: { clinicId: clinic.id, active: true },
      orderBy: { name: "asc" },
    });
  }

  const hours = clinic?.workingHours && typeof clinic.workingHours === "object" && clinic.workingHours !== null && "text" in clinic.workingHours
    ? String((clinic.workingHours as { text?: string }).text ?? "")
    : "";

  return (
    <div className="space-y-3">
      <div>
        <h1 className="page-title">Konfigurime</h1>
        <p className="text-sm text-muted-foreground">Llogaria, siguria dhe klinika</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <section className="surface-card p-4">
          <h2 className="section-title">Llogaria</h2>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[#132238] text-lg font-semibold text-white">{user.fullName.replace(/^Dr\.\s*/i, "").slice(0, 1)}</span>
            <div>
              <p className="font-medium">{user.fullName}</p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
              <p className="text-xs text-muted-foreground">{roleLabel[user.role]}</p>
            </div>
          </div>
        </section>
        <section className="surface-card p-4">
          <h2 className="section-title">Klinika</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <p><span className="block text-xs text-muted-foreground">Emri</span>{user.clinicName}</p>
            <p><span className="block text-xs text-muted-foreground">Qyteti</span>{user.clinicCity}</p>
            <p><span className="block text-xs text-muted-foreground">Gjuha</span>Shqip</p>
            <p><span className="block text-xs text-muted-foreground">Zona kohore</span>Europe/Tirane</p>
            <p><span className="block text-xs text-muted-foreground">Monedha</span>ALL</p>
          </div>
        </section>
      </div>

      <SecurityPanel totpEnabled={user.totpEnabled} />

      {clinic && (
        <>
          <ClinicSettingsForm
            canEdit={userCan(user, "clinic_settings", "UPDATE")}
            clinic={{
              name: clinic.name,
              nipt: clinic.nipt ?? "",
              city: clinic.city,
              address: clinic.address,
              phone: clinic.phone,
              email: clinic.email,
              workingHours: hours,
              notifyEmail: clinic.notifyEmail,
              notifySms: clinic.notifySms,
              notifyAppointments: clinic.notifyAppointments,
              petShopEnabled: clinic.petShopEnabled,
              bookingEnabled: clinic.bookingEnabled,
              bookingAutoConfirm: clinic.bookingAutoConfirm,
              notifyPush: clinic.notifyPush,
              whatsappEnabled: clinic.whatsappEnabled,
              aiEnabled: clinic.aiEnabled,
              slug: clinic.slug,
            }}
          />
          <div className="grid gap-3 lg:grid-cols-2">
            <section className="surface-card p-4">
              <h2 className="section-title">Degët</h2>
              <div className="mt-3 space-y-2 text-sm">
                {clinic.branches.length === 0 && <p className="text-muted-foreground">Nuk ka degë të regjistruara.</p>}
                {clinic.branches.map((branch) => (
                  <p key={branch.id} className="rounded-xl bg-[#f4f8f8] px-3 py-2">{branch.name} · {branch.address}</p>
                ))}
              </div>
            </section>
            <section className="surface-card p-4">
              <h2 className="section-title">Kabinetet</h2>
              <div className="mt-3 space-y-2 text-sm">
                {clinic.rooms.map((room) => <p key={room.id} className="rounded-xl bg-[#f4f8f8] px-3 py-2">{room.name} · {room.kind}</p>)}
              </div>
            </section>
            <section className="surface-card p-4">
              <h2 className="section-title">Shërbimet dhe çmimet</h2>
              <div className="mt-3 space-y-2 text-sm">
                {clinic.services.map((service) => (
                  <p key={service.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f4f8f8] px-3 py-2">
                    <span>{service.name}</span>
                    <span className="text-muted-foreground">{formatMoney(Number(service.priceAll))} · {service.durationMin} min</span>
                  </p>
                ))}
              </div>
            </section>
            <section className="surface-card p-4">
              <h2 className="section-title">Llojet e kafshëve</h2>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                {clinic.speciesTypes.map((item) => <span key={item.id} className="rounded-full bg-[#e7f6f4] px-3 py-1 text-[#0d766e]">{item.name}</span>)}
              </div>
              {userCan(user, "clinic_settings", "UPDATE") && <div className="mt-3"><SpeciesForm /></div>}
            </section>
            <section className="surface-card p-4">
              <h2 className="section-title">Modelet e dokumenteve</h2>
              <div className="mt-3 space-y-2 text-sm">
                {clinic.templates.map((template) => <p key={template.id} className="rounded-xl bg-[#f4f8f8] px-3 py-2">{template.name}</p>)}
              </div>
            </section>
          </div>
          {userCan(user, "staff", "VIEW") && (
            <section id="personeli" className="surface-card p-4">
              <h2 className="section-title">Stafi</h2>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {clinic.users.map((member) => (
                  <div key={member.id} className="flex items-center gap-3 rounded-xl bg-[#f4f8f8] px-3 py-2">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-[#132238] text-sm font-semibold text-white">{member.fullName.replace(/^Dr\.\s*/i, "").slice(0, 1)}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{member.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">{roleLabel[member.role]} · {member.email}</p>
                    </div>
                  </div>
                ))}
              </div>
              {userCan(user, "staff", "MANAGE") && <StaffForm />}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <SettingsBody />
    </Suspense>
  );
}
