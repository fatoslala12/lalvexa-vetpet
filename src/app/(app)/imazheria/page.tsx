import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { canWriteClinical } from "@/lib/clinical";
import { imagingLabel } from "@/lib/advanced";
import { Denied } from "@/components/denied";
import { ImagingForm, ImagingReportForm } from "@/components/advanced-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function Body() {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const [studies, patients] = await Promise.all([
    prisma.imagingStudy.findMany({
      where: { clinicId: user.clinicId },
      include: { patient: true, author: true, documents: { where: { deletedAt: null } } },
      orderBy: { examinedAt: "desc" },
      take: 40,
    }),
    prisma.patient.findMany({ where: { clinicId: user.clinicId, status: { not: "DECEASED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Imazheria</h1>
        <p className="text-sm text-muted-foreground">Radiografi, ekografi, dokumente dhe raport. Integrimi DICOM mbetet mundësi e mëvonshme.</p>
      </div>
      {canWriteClinical(user) && patients.length > 0 && <ImagingForm patients={patients} />}
      {studies.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka ekzaminime të regjistruara.</p>}
      {studies.map((study) => (
        <Card key={study.id} className="border-0 shadow-sm">
          <CardContent className="space-y-2 pt-4 text-sm">
            <p className="font-medium">{study.patient.name} · {imagingLabel[study.modality]}</p>
            <p className="text-xs text-muted-foreground">{formatDateTime(study.examinedAt)} · {study.author.fullName}</p>
            <p>{study.report || "Pa raport ende."}</p>
            {canWriteClinical(user) && <ImagingReportForm studyId={study.id} report={study.report} />}
            {study.documents.map((document) => <a key={document.id} className="block text-primary" href={`/api/documents/${document.id}`}>{document.title}</a>)}
            {canWriteClinical(user) && <DocumentUpload patientId={study.patientId} imagingStudyId={study.id} />}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function ImagingPage() {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Body /></Suspense>;
}
