import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime } from "@/lib/format";
import { canApproveClinical, canWriteClinical, preventiveLabel, visitStatusLabel } from "@/lib/clinical";
import { Denied } from "@/components/denied";
import { VisitEditor } from "@/components/visit-editor";
import { ChargeForm, InvoiceFromVisitButton, PrescriptionForm, PreventiveForm, VaccinationForm } from "@/components/clinical-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function VisitBody({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const { id } = await params;
  const visit = await prisma.visit.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      patient: { include: { client: true } },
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

  return (
    <div className="space-y-5">
      <Link href="/vizitat" className="text-sm text-primary">Kthehu te vizitat</Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{visit.patient.name} · {visitStatusLabel[visit.status]}</h1>
        <p className="text-sm text-muted-foreground">
          {visit.patient.client.fullName} · {formatDateTime(visit.visitedAt)} · {visit.vet.fullName}
        </p>
        <Link href={`/pacientet/${visit.patientId}`} className="text-sm text-primary">Hap kartelën</Link>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Dokumentimi klinik</CardTitle></CardHeader>
        <CardContent>
          <VisitEditor
            canEdit={canWriteClinical(user)}
            canFinalize={canApproveClinical(user)}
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
          />
        </CardContent>
      </Card>

      {visit.addenda.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Shtesat e dokumentuara</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {visit.addenda.map((item) => (
              <p key={item.id}>{formatDateTime(item.createdAt)} · {item.body}</p>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Shërbimet, produktet dhe faturimi</CardTitle></CardHeader>
          <CardContent className="space-y-3">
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
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Dokumentet dhe fotografitë</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {visit.documents.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka dokumente ose fotografi për këtë vizitë.</p>}
            {visit.documents.map((document) => (
              <p key={document.id} className="text-sm">
                <a className="text-primary" href={`/api/documents/${document.id}`}>{document.title}</a> · {document.kind}
              </p>
            ))}
            {canWriteClinical(user) && <DocumentUpload patientId={visit.patientId} visitId={visit.id} />}
          </CardContent>
        </Card>
      </div>

      {canApproveClinical(user) && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="font-medium">Receta</h2>
            <PrescriptionForm patientId={visit.patientId} visitId={visit.id} />
            {visit.prescriptions.map((prescription) => (
              <p key={prescription.id} className="text-sm">
                {prescription.items.map((item) => item.medication).join(", ")} · {prescription.vet.fullName}
                {prescription.status === "ISSUED" && <> · <a className="text-primary" href={`/api/prescriptions/${prescription.id}/pdf`}>PDF</a></>}
              </p>
            ))}
          </div>
          <div className="space-y-3">
            <h2 className="font-medium">Vaksina dhe kujdesi parandalues</h2>
            <VaccinationForm patientId={visit.patientId} visitId={visit.id} />
            <PreventiveForm patientId={visit.patientId} visitId={visit.id} />
            {visit.vaccinations.map((item) => (
              <p key={item.id} className="text-sm">{item.vaccineType} · lot {item.lotNumber} · {formatDate(item.administeredAt)}</p>
            ))}
            {visit.preventives.map((item) => (
              <p key={item.id} className="text-sm">{preventiveLabel[item.kind]} · {item.product} · {item.dose}</p>
            ))}
          </div>
        </div>
      )}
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
