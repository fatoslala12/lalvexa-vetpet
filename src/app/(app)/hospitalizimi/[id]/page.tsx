import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { canWriteClinical } from "@/lib/clinical";
import { hospitalStatusLabel } from "@/lib/advanced";
import { Denied } from "@/components/denied";
import { HospitalCareForm, TaskDoneButton } from "@/components/advanced-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function Body({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("clinical_records", "VIEW");
  if (!user) return <Denied />;
  const { id } = await params;
  const stay = await prisma.hospitalization.findFirst({
    where: { id, clinicId: user.clinicId },
    include: {
      patient: true,
      cage: true,
      vet: true,
      tasks: { include: { assignee: true } },
      plans: true,
      administrations: { include: { staff: true }, orderBy: { administeredAt: "desc" } },
      documents: { where: { deletedAt: null } },
    },
  });
  if (!stay) notFound();
  const staff = await prisma.user.findMany({ where: { clinicId: user.clinicId, active: true, role: { not: "PET_OWNER" } }, select: { id: true, fullName: true } });
  return (
    <div className="space-y-5">
      <Link href="/hospitalizimi" className="text-sm text-primary">Kthehu te tabela</Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{stay.patient.name} · {hospitalStatusLabel[stay.status]}</h1>
        <p className="text-sm text-muted-foreground">{stay.reason} · {stay.cage?.name ?? "Pa kafaz"} · {stay.vet.fullName}</p>
      </div>
      {canWriteClinical(user) && stay.status !== "DISCHARGED" && (
        <HospitalCareForm
          stayId={stay.id}
          staff={staff.map((item) => ({ id: item.id, name: item.fullName }))}
          plans={stay.plans.map((plan) => ({ id: plan.id, medication: plan.medication }))}
        />
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Detyrat</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {stay.tasks.length === 0 && <p className="text-muted-foreground">Nuk ka detyra.</p>}
            {stay.tasks.map((task) => (
              <div key={task.id} className="flex flex-wrap items-center justify-between gap-2">
                <p>{task.title} · {task.assignee?.fullName ?? "Pa caktim"} · {task.doneAt ? "Kryer" : "Hapur"}</p>
                {canWriteClinical(user) && !task.doneAt && stay.status !== "DISCHARGED" && <TaskDoneButton stayId={stay.id} taskId={task.id} />}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm"><CardHeader><CardTitle>Trajtimet e planifikuara</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">{stay.plans.map((plan) => <p key={plan.id}>{plan.medication} · {plan.dose} · {plan.schedule}</p>)}</CardContent></Card>
        <Card className="border-0 shadow-sm"><CardHeader><CardTitle>Administrimet</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">{stay.administrations.map((item) => <p key={item.id}>{formatDateTime(item.administeredAt)} · {item.medication} · {item.quantity.toString()} {item.unit} · {item.staff.fullName}</p>)}</CardContent></Card>
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Dokumentet</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {stay.documents.map((document) => <a key={document.id} className="block text-sm text-primary" href={`/api/documents/${document.id}`}>{document.title}</a>)}
          {canWriteClinical(user) && <DocumentUpload patientId={stay.patientId} hospitalizationId={stay.id} />}
        </CardContent>
      </Card>
    </div>
  );
}

export default function HospitalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Body params={params} /></Suspense>;
}
