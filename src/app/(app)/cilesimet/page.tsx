import { Suspense } from "react";
import { requireClinicUser, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { roleLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SecurityPanel } from "@/components/security-panel";
import { ClinicSettingsForm } from "@/components/clinic-settings-form";
import { SpeciesForm } from "@/components/chart-actions";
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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Konfigurime</h1>
        <p className="text-sm text-muted-foreground">Llogaria, siguria dhe klinika</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Llogaria</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Emri:</span> {user.fullName}</p>
            <p><span className="text-muted-foreground">Email:</span> {user.email}</p>
            <p><span className="text-muted-foreground">Roli:</span> {roleLabel[user.role]}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Klinika</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Emri:</span> {user.clinicName}</p>
            <p><span className="text-muted-foreground">Qyteti:</span> {user.clinicCity}</p>
            <p><span className="text-muted-foreground">Gjuha:</span> Shqip</p>
            <p><span className="text-muted-foreground">Zona kohore:</span> Europe/Tirane</p>
            <p><span className="text-muted-foreground">Monedha:</span> ALL</p>
          </CardContent>
        </Card>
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
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-0 shadow-sm">
              <CardHeader><CardTitle>Degët</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {clinic.branches.length === 0 && <p className="text-muted-foreground">Nuk ka degë të regjistruara.</p>}
                {clinic.branches.map((branch) => (
                  <p key={branch.id}>{branch.name} · {branch.address}</p>
                ))}
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardHeader><CardTitle>Kabinetet</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {clinic.rooms.map((room) => <p key={room.id}>{room.name} · {room.kind}</p>)}
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardHeader><CardTitle>Shërbimet dhe çmimet</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {clinic.services.map((service) => (
                  <p key={service.id}>{service.name} · {formatMoney(Number(service.priceAll))} · {service.durationMin} min</p>
                ))}
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardHeader><CardTitle>Llojet e kafshëve</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                {clinic.speciesTypes.map((item) => <p key={item.id}>{item.name}</p>)}
                {userCan(user, "clinic_settings", "UPDATE") && <SpeciesForm />}
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardHeader><CardTitle>Modelet e dokumenteve</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {clinic.templates.map((template) => <p key={template.id}>{template.name}</p>)}
              </CardContent>
            </Card>
          </div>
          {userCan(user, "staff", "VIEW") && (
            <Card id="personeli" className="border-0 shadow-sm">
              <CardHeader><CardTitle>Stafi</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {clinic.users.map((member) => (
                  <p key={member.id}>{member.fullName} · {roleLabel[member.role]} · {member.email}</p>
                ))}
              </CardContent>
            </Card>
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
