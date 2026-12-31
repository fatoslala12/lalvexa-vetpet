import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatMoney } from "@/lib/format";
import { speciesLabel } from "@/lib/labels";
import { invoiceTotal } from "@/lib/queries";
import { PetPortrait } from "@/components/pet-portrait";
import { AnimalForm } from "@/components/chart-actions";
import { ConsentForm, DocumentUpload, OwnerForm } from "@/components/owner-actions";
import { InviteButton, StaffMessageForm } from "@/components/portal-staff";
import { ensureClinicSpecies } from "@/lib/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ClientBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAccess("clients", "VIEW");
  if (!user) return <Denied />;
  await ensureClinicSpecies(user.clinicId);
  const client = await prisma.client.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      patients: true,
      consents: { orderBy: { signedAt: "desc" } },
      documents: { where: { deletedAt: null } },
      invoices: { include: { items: true }, orderBy: { issuedAt: "desc" } },
    },
  });
  if (!client) notFound();

  const [appointments, species, vets] = await Promise.all([
    prisma.appointment.findMany({
      where: { clinicId: user.clinicId, patient: { clientId: client.id } },
      include: { patient: true },
      orderBy: { startsAt: "desc" },
      take: 12,
    }),
    prisma.clinicSpecies.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { clinicId: user.clinicId, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] }, active: true },
      select: { id: true, fullName: true },
    }),
  ]);
  const outstanding = client.invoices
    .filter((invoice) => invoice.status === "ISSUED" || invoice.status === "OVERDUE")
    .reduce((sum, invoice) => sum + invoiceTotal(invoice.items), 0);
  const paid = client.invoices
    .filter((invoice) => invoice.status === "PAID")
    .reduce((sum, invoice) => sum + invoiceTotal(invoice.items), 0);

  return (
    <div className="space-y-5">
      <Link href="/klientet" className="text-sm text-primary">Kthehu te pronarët</Link>
      <div>
        <h1 className="text-2xl font-semibold">{client.fullName}</h1>
        <p className="text-sm text-muted-foreground">{client.phone} · {client.email ?? "Pa email"}</p>
        {userCan(user, "clients", "UPDATE") && <div className="mt-3"><InviteButton clientId={client.id} /></div>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Të dhënat</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>Emri: {client.firstName} {client.lastName}</p>
            <p>Adresa: {client.address ?? client.city}</p>
            <p>Kontakt alternativ: {client.altContactName ?? "—"} {client.altContactPhone ?? ""}</p>
            <p>Komunikimi: {[client.preferCall ? "telefon" : "", client.preferEmail ? "email" : "", client.preferSms ? "SMS" : ""].filter(Boolean).join(", ") || "Pa preferencë"}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Detyrimet financiare</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {userCan(user, "invoices", "VIEW") ? (
              <>
                <p className="text-2xl font-semibold">{formatMoney(outstanding)}</p>
                <p className="text-muted-foreground">Të paguara: {formatMoney(paid)}</p>
              </>
            ) : <p>Nuk ke leje financiare.</p>}
          </CardContent>
        </Card>
      </div>
      {userCan(user, "clients", "UPDATE") && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Ndrysho pronarin</CardTitle></CardHeader>
          <CardContent>
            <OwnerForm
              initial={{
                id: client.id,
                firstName: client.firstName,
                lastName: client.lastName,
                phone: client.phone,
                email: client.email ?? "",
                city: client.city,
                address: client.address ?? "",
                altContactName: client.altContactName ?? "",
                altContactPhone: client.altContactPhone ?? "",
                preferEmail: client.preferEmail,
                preferSms: client.preferSms,
                preferCall: client.preferCall,
              }}
            />
          </CardContent>
        </Card>
      )}
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Kafshët e regjistruara</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {client.patients.length === 0 && <p className="text-sm text-muted-foreground">Ky pronar nuk ka kafshë të regjistruara.</p>}
            {client.patients.map((patient) => (
              <Link key={patient.id} href={`/pacientet/${patient.id}`} className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3">
                <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} />
                <div>
                  <p className="font-medium">{patient.name}</p>
                  <p className="text-sm text-muted-foreground">{patient.patientCode} · {patient.speciesName ?? speciesLabel[patient.species]}</p>
                </div>
              </Link>
            ))}
          </div>
          {userCan(user, "patients", "CREATE") && (
            <AnimalForm
              clientId={client.id}
              clients={[{ id: client.id, label: client.fullName }]}
              species={species.map((item) => ({ code: item.code, name: item.name }))}
              vets={vets.map((vet) => ({ id: vet.id, label: vet.fullName }))}
            />
          )}
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Historiku i takimeve</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {appointments.length === 0 && <p className="text-muted-foreground">Nuk ka takime.</p>}
            {appointments.map((appointment) => (
              <p key={appointment.id}>{formatDateTime(appointment.startsAt)} · {appointment.patient.name} · {appointment.reason}</p>
            ))}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Faturat dhe pagesat</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {!userCan(user, "invoices", "VIEW") && <p className="text-muted-foreground">Nuk ke leje financiare.</p>}
            {userCan(user, "invoices", "VIEW") && client.invoices.map((invoice) => (
              <p key={invoice.id}>{invoice.number} · {invoice.status} · {formatMoney(invoiceTotal(invoice.items))}{invoice.paidAt ? ` · paguar ${formatDateTime(invoice.paidAt)}` : ""}</p>
            ))}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm lg:col-span-2">
          <CardHeader><CardTitle>Dokumentet dhe pëlqimet</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {userCan(user, "clients", "UPDATE") && <ConsentForm clientId={client.id} />}
            {userCan(user, "clients", "UPDATE") && <DocumentUpload clientId={client.id} />}
            {client.consents.length === 0 && client.documents.length === 0 && <p className="text-muted-foreground">Nuk ka dokumente ose pëlqime.</p>}
            {client.consents.map((consent) => <p key={consent.id}>{consent.kind} · {consent.granted ? "Dhënë" : "Refuzuar"} · {formatDateTime(consent.signedAt)}</p>)}
            {client.documents.map((document) => (
              <p key={document.id}><a className="text-primary" href={`/api/documents/${document.id}`}>{document.title}</a></p>
            ))}
          </CardContent>
        </Card>
      </div>
      {userCan(user, "clients", "UPDATE") && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Mesazhet me pronarin</CardTitle></CardHeader>
          <CardContent>
            <StaffMessageForm clientId={client.id} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <ClientBody params={params} />
    </Suspense>
  );
}
