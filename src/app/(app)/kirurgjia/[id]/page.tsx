import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { canWriteClinical } from "@/lib/clinical";
import { surgeryStatusLabel } from "@/lib/advanced";
import { Denied } from "@/components/denied";
import { SurgeryEditor } from "@/components/advanced-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function Body({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const { id } = await params;
  const surgery = await prisma.surgery.findFirst({
    where: { id, clinicId: user.clinicId },
    include: { patient: true, surgeon: true, room: true, team: { include: { user: true } }, documents: { where: { deletedAt: null } } },
  });
  if (!surgery) notFound();
  return (
    <div className="space-y-5">
      <Link href="/kirurgjia" className="text-sm text-primary">Kthehu te kirurgjia</Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{surgery.patient.name} · {surgery.procedureName}</h1>
        <p className="text-sm text-muted-foreground">{formatDateTime(surgery.plannedAt)} · {surgery.surgeon.fullName} · {surgery.room?.name ?? "Pa sallë"} · {surgeryStatusLabel[surgery.status]}</p>
        <p className="text-sm">Ekipi: {surgery.team.map((member) => `${member.user.fullName} (${member.duty})`).join(", ") || "Vetëm kirurgu"}</p>
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Dokumentimi kirurgjikal</CardTitle></CardHeader>
        <CardContent>
          {canWriteClinical(user) ? (
            <SurgeryEditor
              surgery={{
                id: surgery.id,
                status: surgery.status,
                preopAssessment: surgery.preopAssessment,
                checklistIdentity: surgery.checklistIdentity,
                checklistProcedure: surgery.checklistProcedure,
                checklistConsent: surgery.checklistConsent,
                checklistAnesthesia: surgery.checklistAnesthesia,
                checklistEquipment: surgery.checklistEquipment,
                ownerConsentName: surgery.ownerConsentName ?? "",
                anesthesiaNotes: surgery.anesthesiaNotes,
                operativeReport: surgery.operativeReport,
                postopMonitoring: surgery.postopMonitoring,
                dischargeAdvice: surgery.dischargeAdvice,
              }}
            />
          ) : (
            <p className="text-sm">{surgery.operativeReport || "Raporti kërkon leje klinike."}</p>
          )}
        </CardContent>
      </Card>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Dokumentet</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {surgery.documents.map((document) => <a key={document.id} className="block text-sm text-primary" href={`/api/documents/${document.id}`}>{document.title}</a>)}
          {canWriteClinical(user) && <DocumentUpload patientId={surgery.patientId} surgeryId={surgery.id} />}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SurgeryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Body params={params} /></Suspense>;
}
