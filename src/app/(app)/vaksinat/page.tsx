import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { canApproveClinical, vaccinePlanLabel } from "@/lib/clinical";
import { Denied } from "@/components/denied";
import { PlanActions, ProtocolForm, VaccinationForm } from "@/components/clinical-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function VaccineBody() {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const [done, plans, protocols, patients] = await Promise.all([
    prisma.vaccination.findMany({
      where: { clinicId: user.clinicId },
      include: { patient: true, vet: true, documents: { where: { deletedAt: null } } },
      orderBy: { administeredAt: "desc" },
      take: 30,
    }),
    prisma.vaccinePlanItem.findMany({
      where: { clinicId: user.clinicId, status: { in: ["PROPOSED", "APPROVED"] } },
      include: { patient: true },
      orderBy: { dueAt: "asc" },
    }),
    prisma.vaccineProtocol.findMany({
      where: { clinicId: user.clinicId, active: true },
      include: { doses: { orderBy: { sequence: "asc" } } },
      orderBy: { name: "asc" },
    }),
    prisma.patient.findMany({
      where: { clinicId: user.clinicId, status: { not: "DECEASED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const due = plans.filter((item) => item.status === "APPROVED" && item.dueAt >= now && item.dueAt <= soon);
  const overdue = plans.filter((item) => item.status === "APPROVED" && item.dueAt < now);
  const planned = plans.filter((item) => item.status === "APPROVED" && item.dueAt > soon);
  const proposed = plans.filter((item) => item.status === "PROPOSED");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vaccine Center</h1>
        <p className="text-sm text-muted-foreground">Planet gjenerohen nga skema të miratuara dhe nuk bëhen aktive pa miratimin e veterinerit.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Vaksina të kryera</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {done.length === 0 && <p className="text-muted-foreground">Nuk ka vaksinime të regjistruara.</p>}
            {done.map((item) => (
              <div key={item.id} className="space-y-1">
                <p>{item.patient.name} · {item.vaccineType} · {item.manufacturer} · lot {item.lotNumber} · {formatDate(item.administeredAt)} · {item.vet.fullName}</p>
                <p className="text-xs text-muted-foreground">
                  Skadon: {item.expiresAt ? formatDate(item.expiresAt) : "—"} · Doza pasuese: {item.nextDoseAt ? formatDate(item.nextDoseAt) : "—"}
                </p>
                {item.documents.map((document) => (
                  <a key={document.id} className="block text-primary" href={`/api/documents/${document.id}`}>{document.title}</a>
                ))}
                {canApproveClinical(user) && item.id === done[0]?.id && (
                  <DocumentUpload patientId={item.patientId} vaccinationId={item.id} />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Vaksina në afat</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {due.length === 0 && <p className="text-muted-foreground">Nuk ka vaksina në afatin 30-ditor.</p>}
            {due.map((item) => <p key={item.id}>{item.patient.name} · {item.vaccineType} · {formatDate(item.dueAt)}</p>)}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Vaksina të vonuara</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {overdue.length === 0 && <p className="text-muted-foreground">Nuk ka vaksina të vonuara.</p>}
            {overdue.map((item) => <p key={item.id}>{item.patient.name} · {item.vaccineType} · {formatDate(item.dueAt)}</p>)}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Vaksina të planifikuara</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {planned.length === 0 && <p className="text-muted-foreground">Nuk ka vaksina të planifikuara më vonë.</p>}
            {planned.map((item) => <p key={item.id}>{item.patient.name} · {item.vaccineType} · {formatDate(item.dueAt)} · {vaccinePlanLabel[item.status]}</p>)}
          </CardContent>
        </Card>
      </div>

      {canApproveClinical(user) && patients.length > 0 && <VaccinationForm patients={patients} />}

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Skemat dhe planet</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {protocols.map((protocol) => (
            <p key={protocol.id} className="text-sm">
              {protocol.name} · {protocol.approvedAt ? "E miratuar" : "Pret miratim"} · {protocol.doses.map((dose) => dose.vaccineType).join(", ")}
            </p>
          ))}
          {canApproveClinical(user) && <ProtocolForm />}
          <PlanActions
            patients={patients}
            protocols={protocols.map((protocol) => ({ id: protocol.id, name: protocol.name, approved: Boolean(protocol.approvedAt) }))}
            proposed={proposed.map((item) => ({ id: item.id, label: `${item.patient.name} · ${item.vaccineType} · ${formatDate(item.dueAt)}` }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default function VaccineCenterPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <VaccineBody />
    </Suspense>
  );
}
