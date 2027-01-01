import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import QRCode from "qrcode";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { patientStatusLabel, recordKindLabel, sexLabel, speciesLabel, sterilizationLabel } from "@/lib/labels";
import { invoiceTotal } from "@/lib/queries";
import { PetPortrait } from "@/components/pet-portrait";
import { PatientBadge } from "@/components/status-badge";
import {
  AnimalEditForm,
  ArchiveRecordButton,
  PhotoUpload,
  RecordEditForm,
  RecordForm,
  ShareForm,
  WeightForm,
} from "@/components/chart-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const tabs = [
  ["permbledhje", "Përmbledhje"],
  ["historiku", "Historiku mjekësor"],
  ["vizitat", "Vizitat"],
  ["vaksinat", "Vaksinat"],
  ["trajtimet", "Trajtimet"],
  ["recetat", "Recetat"],
  ["analizat", "Analizat"],
  ["kirurgjite", "Kirurgjitë"],
  ["pesha", "Pesha"],
  ["dokumentet", "Dokumentet"],
  ["faturat", "Faturat"],
] as const;

async function PatientBody({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab = "permbledhje" } = await searchParams;
  const user = await requireAccess("patients", "VIEW");
  if (!user) return <Denied />;
  const showClinical = userCan(user, "clinical_records", "VIEW");

  const patient = await prisma.patient.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      client: true,
      primaryVet: true,
      visits: { orderBy: { visitedAt: "desc" }, include: { vet: true } },
      vaccinations: { orderBy: { administeredAt: "desc" }, include: { vet: true } },
      prescriptions: { orderBy: { createdAt: "desc" }, include: { items: true, vet: true } },
      preventives: { orderBy: { givenAt: "desc" }, include: { vet: true } },
      appointments: { orderBy: { startsAt: "desc" }, take: 12 },
      invoices: { include: { items: true }, orderBy: { issuedAt: "desc" } },
      weights: { orderBy: { measuredAt: "desc" } },
      documents: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } },
      records: {
        where: { deletedAt: null },
        orderBy: { occurredAt: "desc" },
        include: { versions: { orderBy: { version: "desc" } } },
      },
    },
  });
  if (!patient) notFound();

  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const qrUrl = `${process.env.APP_URL || (host ? `${proto}://${host}` : "")}/kafsha/${patient.qrToken}`;
  const qr = await QRCode.toDataURL(qrUrl, { margin: 1, width: 160 });

  const authorIds = [...new Set(patient.records.flatMap((record) => [record.authorId, ...record.versions.map((version) => version.authorId)]))];
  const authors = authorIds.length
    ? await prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, fullName: true } })
    : [];
  const authorName = Object.fromEntries(authors.map((author) => [author.id, author.fullName]));
  const vets = await prisma.user.findMany({
    where: { clinicId: user.clinicId, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] }, active: true },
    select: { id: true, fullName: true },
    orderBy: { fullName: "asc" },
  });

  const kindForTab: Record<string, string | undefined> = {
    vizitat: "VISIT",
    vaksinat: "VACCINE",
    trajtimet: "TREATMENT",
    recetat: "PRESCRIPTION",
    analizat: "LAB",
    kirurgjite: "SURGERY",
  };
  const filtered = kindForTab[tab]
    ? patient.records.filter((record) => record.kind === kindForTab[tab])
    : patient.records;

  const timeline = [
    ...patient.records.map((record) => ({
      id: `r-${record.id}`,
      at: record.occurredAt,
      title: record.title,
      detail: `${recordKindLabel[record.kind]} · versioni ${record.version} · ${authorName[record.authorId] ?? "Staf"}`,
      href: `/pacientet/${patient.id}?tab=historiku`,
    })),
    ...patient.visits.map((visit) => ({
      id: `v-${visit.id}`,
      at: visit.visitedAt,
      title: visit.complaint,
      detail: showClinical ? `${visit.diagnosis} · ${visit.vet.fullName}` : "Vizitë",
      href: `/vizitat/${visit.id}`,
    })),
    ...patient.weights.map((entry) => ({
      id: `w-${entry.id}`,
      at: entry.measuredAt,
      title: `Pesha ${entry.weightKg.toString()} kg`,
      detail: "Matje peshe",
      href: `/pacientet/${patient.id}?tab=pesha`,
    })),
    ...patient.appointments.map((appointment) => ({
      id: `a-${appointment.id}`,
      at: appointment.startsAt,
      title: appointment.reason,
      detail: "Takim",
      href: "/takimet",
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="space-y-5">
      <Link href="/pacientet" className="text-sm text-primary">Kthehu te kafshët</Link>
      <Card className="border-0 shadow-sm">
        <CardContent className="flex flex-col gap-4 pt-6 md:flex-row md:items-center">
          {patient.photoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/patients/${patient.id}/photo`} alt={`Fotografia e ${patient.name}`} className="size-24 rounded-2xl object-cover" />
          ) : (
            <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} size={96} />
          )}
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="page-title">{patient.name}</h1>
              <PatientBadge status={patient.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {patient.patientCode} · {patient.speciesName ?? speciesLabel[patient.species]} · {patient.breed} · {sexLabel[patient.sex]}
            </p>
            <p className="mt-2 text-sm">
              Pronari: <Link href={`/klientet/${patient.clientId}`} className="text-primary">{patient.client.fullName}</Link>
              {patient.primaryVet ? ` · Veterineri: ${patient.primaryVet.fullName}` : ""}
            </p>
            {userCan(user, "patients", "UPDATE") && <div className="mt-3"><PhotoUpload patientId={patient.id} /></div>}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR i profilit të kufizuar" className="size-28 rounded-xl border bg-white p-1" />
        </CardContent>
      </Card>

      <div className="flex gap-1 overflow-auto border-b">
        {tabs.map(([key, label]) => (
          <Link
            key={key}
            href={`/pacientet/${patient.id}?tab=${key}`}
            className={`relative whitespace-nowrap px-3 py-2 text-sm ${tab === key ? "font-medium text-foreground" : "text-muted-foreground"}`}
          >
            {label}
            {tab === key && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link className="rounded-lg border px-3 py-1.5 text-sm" href="/takimet?new=1">Krijo takim</Link>
        <Link className="rounded-lg border px-3 py-1.5 text-sm" href={`/vizitat`}>Hap vizitat</Link>
        <Link className="rounded-lg border px-3 py-1.5 text-sm" href="/vaksinat">Vaksinat</Link>
      </div>

      {tab === "permbledhje" && (
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Pesha", patient.weightKg ? `${patient.weightKg.toString()} kg` : "—"],
            ["Mikroçipi", patient.microchip ?? "—"],
            ["Pasaporta", patient.passportNumber ?? "—"],
            ["Lindja", patient.birthDate ? formatDate(patient.birthDate) : patient.approximateAge ?? "—"],
            ["Ngjyra", patient.color ?? "—"],
            ["Sterilizimi", sterilizationLabel[patient.sterilization]],
            ["Alergjitë", patient.allergies ?? "Asnjë e shënuar"],
            ["Sëmundjet kronike", patient.chronicConditions ?? "Asnjë e shënuar"],
            ["Statusi", patientStatusLabel[patient.status]],
          ].map(([label, value]) => (
            <Card key={label} className="border-0 shadow-sm">
              <CardHeader className="pb-1"><CardTitle className="text-sm text-muted-foreground">{label}</CardTitle></CardHeader>
              <CardContent className="text-sm font-medium">{value}</CardContent>
            </Card>
          ))}
          {userCan(user, "patients", "UPDATE") && (
            <Card className="border-0 shadow-sm md:col-span-3">
              <CardHeader><CardTitle>Përditëso kartelën</CardTitle></CardHeader>
              <CardContent>
                <AnimalEditForm
                  patient={{
                    id: patient.id,
                    name: patient.name,
                    breed: patient.breed,
                    color: patient.color ?? "",
                    microchip: patient.microchip ?? "",
                    passportNumber: patient.passportNumber ?? "",
                    approximateAge: patient.approximateAge ?? "",
                    allergies: patient.allergies ?? "",
                    chronicConditions: patient.chronicConditions ?? "",
                    sterilization: patient.sterilization,
                    status: patient.status,
                    primaryVetId: patient.primaryVetId ?? "",
                  }}
                  vets={vets.map((vet) => ({ id: vet.id, label: vet.fullName }))}
                />
              </CardContent>
            </Card>
          )}
          <Card className="border-0 shadow-sm md:col-span-3">
            <CardHeader><CardTitle>Profili publik me QR</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">QR hap vetëm informacionin që pronari lejon. Kartela e plotë kërkon hyrje në sistem.</p>
              {userCan(user, "patients", "UPDATE") && (
                <ShareForm
                  patientId={patient.id}
                  sharePublicName={patient.sharePublicName}
                  sharePublicSpecies={patient.sharePublicSpecies}
                  sharePublicVaccines={patient.sharePublicVaccines}
                  sharePublicContact={patient.sharePublicContact}
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "historiku" && (
        <div className="space-y-3">
          {showClinical && userCan(user, "clinical_records", "CREATE") && <RecordForm patientId={patient.id} defaultKind="NOTE" />}
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle>Historiku mjekësor</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {timeline.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka ngjarje në kartelë.</p>}
              {timeline.map((item) => (
                <Link key={item.id} href={item.href} className="block border-l-2 border-primary/40 pl-3">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(item.at)} · {item.detail}</p>
                </Link>
              ))}
            </CardContent>
          </Card>
          {patient.records.map((record) => (
            <Card key={record.id} className="border-0 shadow-sm">
              <CardContent className="space-y-2 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{record.title}</p>
                  <div className="flex gap-2">
                    {userCan(user, "clinical_records", "UPDATE") && <RecordEditForm recordId={record.id} title={record.title} body={record.body} />}
                    {userCan(user, "clinical_records", "UPDATE") && <ArchiveRecordButton recordId={record.id} />}
                  </div>
                </div>
                <p className="text-sm">{showClinical ? record.body : "Përmbajtja klinike kërkon leje."}</p>
                <p className="text-xs text-muted-foreground">
                  {recordKindLabel[record.kind]} · {formatDateTime(record.occurredAt)} · versioni {record.version} · {authorName[record.authorId] ?? "Staf"}
                </p>
                {showClinical && record.versions.length > 0 && (
                  <div className="space-y-1 text-xs text-muted-foreground">
                    {record.versions.map((version) => (
                      <p key={version.id}>Versioni {version.version} · {authorName[version.authorId] ?? "Staf"} · {formatDateTime(version.createdAt)}</p>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {kindForTab[tab] && (
        <div className="space-y-3">
          {showClinical && userCan(user, "clinical_records", "CREATE") && <RecordForm patientId={patient.id} defaultKind={kindForTab[tab]} />}
          {tab === "vaksinat" && showClinical && patient.vaccinations.map((item) => (
            <Card key={item.id} className="border-0 shadow-sm">
              <CardContent className="space-y-1 pt-4 text-sm">
                <p className="font-medium">{item.vaccineType}</p>
                <p>{item.manufacturer} · lot {item.lotNumber} · {item.vet.fullName}</p>
                <p className="text-xs text-muted-foreground">{formatDate(item.administeredAt)} · doza pasuese {item.nextDoseAt ? formatDate(item.nextDoseAt) : "—"}</p>
              </CardContent>
            </Card>
          ))}
          {tab === "recetat" && showClinical && patient.prescriptions.map((item) => (
            <Card key={item.id} className="border-0 shadow-sm">
              <CardContent className="space-y-1 pt-4 text-sm">
                <p className="font-medium">{item.items.map((entry) => entry.medication).join(", ")}</p>
                <p>{item.vet.fullName} · {item.status === "ISSUED" ? "E lëshuar" : "Skicë"}</p>
                {item.status === "ISSUED" && <a className="text-primary" href={`/api/prescriptions/${item.id}/pdf`}>PDF e recetës</a>}
              </CardContent>
            </Card>
          ))}
          {tab === "trajtimet" && showClinical && patient.preventives.map((item) => (
            <Card key={item.id} className="border-0 shadow-sm">
              <CardContent className="space-y-1 pt-4 text-sm">
                <p className="font-medium">{item.product} · {item.dose}</p>
                <p className="text-xs text-muted-foreground">{formatDate(item.givenAt)} · {item.vet.fullName}</p>
              </CardContent>
            </Card>
          ))}
          {tab === "vizitat" && patient.visits.map((visit) => (
            <Link key={visit.id} href={`/vizitat/${visit.id}`} className="block">
              <Card className="border-0 shadow-sm">
                <CardContent className="space-y-1 pt-4 text-sm">
                  <p className="font-medium">{visit.complaint}</p>
                  <p>{showClinical ? (visit.diagnosis || "Pa diagnozë të finalizuar") : "Diagnoza kërkon leje klinike."}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(visit.visitedAt)} · {visit.vet.fullName}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
          {filtered.length === 0
            && (tab !== "vizitat" || patient.visits.length === 0)
            && (tab !== "vaksinat" || patient.vaccinations.length === 0)
            && (tab !== "recetat" || patient.prescriptions.length === 0)
            && (tab !== "trajtimet" || patient.preventives.length === 0) && (
            <p className="text-sm text-muted-foreground">Nuk ka shënime në këtë seksion.</p>
          )}
          {filtered.map((record) => (
            <Card key={record.id} className="border-0 shadow-sm">
              <CardContent className="space-y-2 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{record.title}</p>
                  <div className="flex gap-2">
                    {userCan(user, "clinical_records", "UPDATE") && <RecordEditForm recordId={record.id} title={record.title} body={record.body} />}
                    {userCan(user, "clinical_records", "UPDATE") && <ArchiveRecordButton recordId={record.id} />}
                  </div>
                </div>
                <p className="text-sm">{showClinical ? record.body : "Përmbajtja klinike kërkon leje."}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(record.occurredAt)} · versioni {record.version} · {authorName[record.authorId] ?? "Staf"}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "pesha" && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Historiku i peshës</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {userCan(user, "patients", "UPDATE") && <WeightForm patientId={patient.id} />}
            {patient.weights.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka matje peshe.</p>}
            {patient.weights.length > 1 && (
              <div className="flex h-28 items-end gap-1">
                {[...patient.weights].reverse().map((entry) => {
                  const max = Math.max(...patient.weights.map((item) => Number(item.weightKg)), 1);
                  return <div key={entry.id} title={`${entry.weightKg.toString()} kg`} className="flex-1 rounded-t bg-primary/70" style={{ height: `${Math.max(8, (Number(entry.weightKg) / max) * 100)}%` }} />;
                })}
              </div>
            )}
            {patient.weights.map((entry) => (
              <p key={entry.id} className="text-sm">{formatDateTime(entry.measuredAt)} · {entry.weightKg.toString()} kg</p>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "dokumentet" && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Dokumentet dhe fotografitë</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {userCan(user, "patients", "UPDATE") && <DocumentUpload patientId={patient.id} clientId={patient.clientId} />}
            {patient.documents.length === 0 && <p className="text-muted-foreground">Nuk ka dokumente të ngarkuara.</p>}
            {patient.documents.map((document) => (
              <p key={document.id}>
                <a className="text-primary" href={`/api/documents/${document.id}`}>{document.title}</a>
                {" · "}{document.kind}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "faturat" && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Faturat</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {!userCan(user, "invoices", "VIEW") && <p className="text-muted-foreground">Nuk ke leje për faturat.</p>}
            {userCan(user, "invoices", "VIEW") && patient.invoices.length === 0 && <p className="text-muted-foreground">Nuk ka fatura për këtë kafshë.</p>}
            {userCan(user, "invoices", "VIEW") && patient.invoices.map((invoice) => (
              <p key={invoice.id}><Link className="text-primary" href={`/faturat/${invoice.id}`}>{invoice.number}</Link> · {formatMoney(invoiceTotal(invoice.items))}</p>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function PatientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PatientBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}
