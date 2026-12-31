import { Suspense } from "react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { canApproveClinical, vaccinePlanLabel } from "@/lib/clinical";
import { Denied } from "@/components/denied";
import { PlanActions, ProtocolForm, VaccinationForm } from "@/components/clinical-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { ActionDialog } from "@/components/action-dialog";
import { Skeleton } from "@/components/ui/skeleton";

const tabs = [
  { id: "permbledhje", label: "Përmbledhja" },
  { id: "afat", label: "Në afat" },
  { id: "vonuara", label: "Të vonuara" },
  { id: "planifikuara", label: "Të planifikuara" },
  { id: "historiku", label: "Historiku" },
  { id: "skemat", label: "Skemat" },
  { id: "dokumentet", label: "Dokumentet" },
];

async function VaccineBody({ searchParams }: { searchParams: Promise<{ tab?: string; pamja?: string }> }) {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const params = await searchParams;
  const tab = tabs.some((item) => item.id === params.tab) ? params.tab! : "permbledhje";
  const calendar = params.pamja === "kalendar";
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const [done, plans, protocols, patients] = await Promise.all([
    prisma.vaccination.findMany({
      where: { clinicId: user.clinicId },
      include: { patient: true, vet: true, documents: { where: { deletedAt: null } } },
      orderBy: { administeredAt: "desc" },
      take: 40,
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
  const documents = done.flatMap((item) => item.documents.map((document) => ({ ...document, patientName: item.patient.name, vaccineType: item.vaccineType })));

  const list = tab === "afat" ? due : tab === "vonuara" ? overdue : tab === "planifikuara" ? planned : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="page-title">Qendra e vaksinimit</h1>
          <p className="text-sm text-muted-foreground">Planet gjenerohen nga skema të miratuara dhe nuk bëhen aktive pa miratimin e veterinerit.</p>
        </div>
        {canApproveClinical(user) && patients.length > 0 && (
          <ActionDialog label="Regjistro vaksinë" title="Regjistrimi i vaksinës" variant="default">
            <VaccinationForm patients={patients} />
          </ActionDialog>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Në afat", due.length, "afat"],
          ["Të vonuara", overdue.length, "vonuara"],
          ["Të planifikuara", planned.length, "planifikuara"],
          ["Të kryera", done.length, "historiku"],
        ].map(([label, value, id]) => (
          <Link key={String(id)} href={`/vaksinat?tab=${id}`} className="surface-card p-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="kpi-value mt-1 text-2xl font-semibold">{value}</p>
          </Link>
        ))}
      </div>
      <WorkspaceTabs base="/vaksinat" current={tab} tabs={tabs} />
      {(tab === "afat" || tab === "vonuara" || tab === "planifikuara") && (
        <div className="flex gap-2 text-sm">
          <Link href={`/vaksinat?tab=${tab}`} className={!calendar ? "font-medium text-primary" : "text-muted-foreground"}>Tabela</Link>
          <Link href={`/vaksinat?tab=${tab}&pamja=kalendar`} className={calendar ? "font-medium text-primary" : "text-muted-foreground"}>Kalendari</Link>
        </div>
      )}

      {tab === "permbledhje" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <PlanList title="Vaksinat në afat" items={due} empty="Nuk ka vaksina në afatin 30-ditor." />
          <PlanList title="Vaksinat e vonuara" items={overdue} empty="Nuk ka vaksina të vonuara." />
        </div>
      )}

      {(tab === "afat" || tab === "vonuara" || tab === "planifikuara") && !calendar && (
        <PlanList title={tabs.find((item) => item.id === tab)?.label ?? ""} items={list} empty="Nuk ka vaksina në këtë listë." />
      )}
      {(tab === "afat" || tab === "vonuara" || tab === "planifikuara") && calendar && (
        <section className="surface-card p-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka data për këtë pamje.</p>}
            {list.map((item) => (
              <Link key={item.id} href={`/pacientet/${item.patientId}?tab=vaksinat`} className="rounded-lg border px-3 py-2 text-sm">
                <p className="font-medium">{formatDate(item.dueAt)}</p>
                <p>{item.patient.name} · {item.vaccineType}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {tab === "historiku" && (
        <section className="surface-card space-y-3 p-4 text-sm">
          {done.length === 0 && <p className="text-muted-foreground">Nuk ka vaksinime të regjistruara.</p>}
          {done.map((item) => (
            <div key={item.id} className="border-l-2 border-primary/30 pl-3">
              <Link href={`/pacientet/${item.patientId}?tab=vaksinat`} className="font-medium text-primary">{item.patient.name}</Link>
              <p>{item.vaccineType} · {item.manufacturer} · lot {item.lotNumber} · {formatDate(item.administeredAt)} · {item.vet.fullName}</p>
              <p className="text-xs text-muted-foreground">Skadon: {item.expiresAt ? formatDate(item.expiresAt) : "—"} · Doza pasuese: {item.nextDoseAt ? formatDate(item.nextDoseAt) : "—"}</p>
            </div>
          ))}
        </section>
      )}

      {tab === "skemat" && (
        <section className="surface-card space-y-4 p-4">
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
          {proposed.length > 0 && <p className="text-sm text-muted-foreground">{proposed.length} plane presin miratim. {proposed.map((item) => vaccinePlanLabel[item.status]).join(", ")}</p>}
        </section>
      )}

      {tab === "dokumentet" && (
        <section className="surface-card space-y-2 p-4 text-sm">
          {documents.length === 0 && <p className="text-muted-foreground">Nuk ka dokumente vaksinimi.</p>}
          {documents.map((document) => (
            <p key={document.id}><a className="text-primary" href={`/api/documents/${document.id}`}>{document.title}</a> · {document.patientName} · {document.vaccineType}</p>
          ))}
          {canApproveClinical(user) && done[0] && <DocumentUpload patientId={done[0].patientId} vaccinationId={done[0].id} />}
        </section>
      )}
    </div>
  );
}

function PlanList({ title, items, empty }: { title: string; items: Array<{ id: string; patientId: string; vaccineType: string; dueAt: Date; patient: { name: string } }>; empty: string }) {
  return (
    <section className="surface-card p-4">
      <h2 className="section-title">{title}</h2>
      <div className="mt-3 space-y-2 text-sm">
        {items.length === 0 && <p className="text-muted-foreground">{empty}</p>}
        {items.map((item) => (
          <p key={item.id}>
            <Link className="text-primary" href={`/pacientet/${item.patientId}?tab=vaksinat`}>{item.patient.name}</Link>
            {" · "}{item.vaccineType} · {formatDate(item.dueAt)}
          </p>
        ))}
      </div>
    </section>
  );
}

export default function VaccineCenterPage({ searchParams }: { searchParams: Promise<{ tab?: string; pamja?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <VaccineBody searchParams={searchParams} />
    </Suspense>
  );
}
