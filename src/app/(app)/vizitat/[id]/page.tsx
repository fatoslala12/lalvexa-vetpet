import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime } from "@/lib/format";
import { canApproveClinical, canWriteClinical, preventiveLabel, visitStatusLabel } from "@/lib/clinical";
import { speciesLabel } from "@/lib/labels";
import { Denied } from "@/components/denied";
import { VisitEditor } from "@/components/visit-editor";
import { ChargeForm, InvoiceFromVisitButton, PrescriptionForm, PreventiveForm, VaccinationForm } from "@/components/clinical-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { PetPortrait } from "@/components/pet-portrait";
import { Skeleton } from "@/components/ui/skeleton";

async function VisitBody({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const { id } = await params;
  const visit = await prisma.visit.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      patient: { include: { client: true, visits: { orderBy: { visitedAt: "desc" }, take: 5 } } },
      vet: true,
      addenda: { orderBy: { createdAt: "asc" } },
      documents: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } },
      prescriptions: { include: { items: true, vet: true }, orderBy: { createdAt: "desc" } },
      charges: { orderBy: { createdAt: "asc" } },
      vaccinations: { orderBy: { administeredAt: "desc" } },
      preventives: { orderBy: { givenAt: "desc" } },
    },
  });
  if (!visit) notFound();

  const [vets, services, products] = await Promise.all([
    prisma.user.findMany({
      where: { clinicId: user.clinicId, active: true, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.clinicService.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.inventoryItem.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
  ]);

  const age = visit.patient.birthDate ? formatDate(visit.patient.birthDate) : visit.patient.approximateAge ?? "Mosha e panjohur";

  return (
    <div className="space-y-4">
      <Link href="/vizitat" className="text-sm text-primary">Kthehu te vizitat</Link>
      <div className="sticky top-[73px] z-20 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
        {visit.patient.photoPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/patients/${visit.patient.id}/photo`} alt={visit.patient.name} className="size-12 rounded-xl object-cover" />
        ) : (
          <PetPortrait name={visit.patient.name} species={visit.patient.species} hue={visit.patient.portraitHue} size={48} />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium">{visit.patient.name} · {visitStatusLabel[visit.status]}</p>
          <p className="text-sm text-muted-foreground">
            {visit.patient.speciesName ?? speciesLabel[visit.patient.species]} · {visit.patient.breed} · {age} · {visit.patient.weightKg ? `${visit.patient.weightKg.toString()} kg` : "pa peshë"} · {visit.patient.client.fullName}
          </p>
          <p className="text-sm">Alergjitë: {visit.patient.allergies || "Asnjë e shënuar"}</p>
        </div>
      </div>

      <VisitEditor
        canEdit={canWriteClinical(user)}
        canFinalize={canApproveClinical(user)}
        chartHref={`/pacientet/${visit.patientId}`}
        vets={vets.map((vet) => ({ id: vet.id, name: vet.fullName }))}
        visit={{
          id: visit.id,
          status: visit.status,
          vetId: visit.vetId,
          visitType: visit.visitType,
          complaint: visit.complaint,
          anamnesis: visit.anamnesis,
          preliminaryDiagnosis: visit.preliminaryDiagnosis,
          diagnosis: visit.diagnosis,
          treatment: visit.treatment,
          recommendations: visit.recommendations,
          medicationsNote: visit.medicationsNote,
          physicalExam: visit.physicalExam,
          clinicalFindings: visit.clinicalFindings,
          soapSubjective: visit.soapSubjective,
          soapObjective: visit.soapObjective,
          soapAssessment: visit.soapAssessment,
          soapPlan: visit.soapPlan,
          weightKg: visit.weightKg?.toString() ?? "",
          temperatureC: visit.temperatureC?.toString() ?? "",
          heartRate: visit.heartRate?.toString() ?? "",
          respiratoryRate: visit.respiratoryRate?.toString() ?? "",
          nextCheckAt: visit.nextCheckAt ? visit.nextCheckAt.toISOString().slice(0, 10) : "",
        }}
        side={(
          <>
            <section className="surface-card p-3 text-sm">
              <h2 className="font-medium">Pacienti</h2>
              <p className="mt-2 text-muted-foreground">{visit.patient.client.fullName}</p>
              <p>Alergjitë: {visit.patient.allergies || "Asnjë"}</p>
              <p>Kronike: {visit.patient.chronicConditions || "Asnjë"}</p>
            </section>
            <section className="surface-card p-3 text-sm">
              <h2 className="font-medium">Historiku</h2>
              <div className="mt-2 space-y-1">
                {visit.patient.visits.map((item) => (
                  <Link key={item.id} href={`/vizitat/${item.id}`} className="block text-primary">{formatDate(item.visitedAt)} · {item.complaint}</Link>
                ))}
              </div>
            </section>
            <section className="surface-card p-3 text-sm">
              <h2 className="font-medium">Shërbimet</h2>
              {visit.charges.length === 0 && <p className="mt-2 text-muted-foreground">Nuk ka shërbime të shtuara.</p>}
              {visit.charges.map((charge) => <p key={charge.id}>{charge.description}</p>)}
            </section>
          </>
        )}
        extras={(
          <div className="grid gap-4 lg:grid-cols-2">
            {visit.addenda.length > 0 && (
              <section className="surface-card p-4 text-sm">
                <h2 className="section-title">Shtesat e dokumentuara</h2>
                {visit.addenda.map((item) => <p key={item.id} className="mt-2">{formatDateTime(item.createdAt)} · {item.body}</p>)}
              </section>
            )}
            <section className="surface-card space-y-3 p-4">
              <h2 className="section-title">Shërbimet dhe faturimi</h2>
              {visit.charges.map((charge) => (
                <p key={charge.id} className="text-sm">
                  {charge.description} · {charge.quantity.toString()}
                  {charge.lotSummary ? ` · lot ${charge.lotSummary}` : ""}
                  {Number(charge.taxRate) > 0 ? ` · TVSH ${charge.taxRate.toString()}%` : ""}
                  {" · "}{charge.invoiceId ? "E faturuar" : "Pa faturë"}
                </p>
              ))}
              {canWriteClinical(user) && <ChargeForm visitId={visit.id} services={services.map((item) => ({ id: item.id, name: item.name }))} products={products.map((item) => ({ id: item.id, name: item.name }))} />}
              {canApproveClinical(user) && <InvoiceFromVisitButton visitId={visit.id} />}
            </section>
            <section className="surface-card space-y-3 p-4">
              <h2 className="section-title">Dokumentet</h2>
              {visit.documents.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka dokumente ose fotografi për këtë vizitë.</p>}
              {visit.documents.map((document) => (
                <p key={document.id} className="text-sm"><a className="text-primary" href={`/api/documents/${document.id}`}>{document.title}</a> · {document.kind}</p>
              ))}
              {canWriteClinical(user) && <DocumentUpload patientId={visit.patientId} visitId={visit.id} />}
            </section>
            {canApproveClinical(user) && (
              <>
                <section className="space-y-3">
                  <h2 className="section-title">Vaksinat dhe recetat</h2>
                  <PrescriptionForm patientId={visit.patientId} visitId={visit.id} />
                  {visit.prescriptions.map((prescription) => (
                    <p key={prescription.id} className="text-sm">
                      {prescription.items.map((item) => item.medication).join(", ")} · {prescription.vet.fullName}
                      {prescription.status === "ISSUED" && <> · <a className="text-primary" href={`/api/prescriptions/${prescription.id}/pdf`}>PDF</a></>}
                    </p>
                  ))}
                  <VaccinationForm patientId={visit.patientId} visitId={visit.id} />
                  <PreventiveForm patientId={visit.patientId} visitId={visit.id} />
                  {visit.vaccinations.map((item) => <p key={item.id} className="text-sm">{item.vaccineType} · lot {item.lotNumber} · {formatDate(item.administeredAt)}</p>)}
                  {visit.preventives.map((item) => <p key={item.id} className="text-sm">{preventiveLabel[item.kind]} · {item.product} · {item.dose}</p>)}
                </section>
              </>
            )}
          </div>
        )}
      />
    </div>
  );
}

export default function VisitPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <VisitBody params={params} />
    </Suspense>
  );
}
