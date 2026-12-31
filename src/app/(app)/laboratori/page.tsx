import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { speciesLabel } from "@/lib/labels";
import { labCategoryLabel, labStatusLabel } from "@/lib/advanced";
import { Denied } from "@/components/denied";
import { LabForms, LabOrderActions } from "@/components/advanced-actions";
import { DocumentUpload } from "@/components/owner-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function Body() {
  const user = await requireAccess("lab", "VIEW");
  if (!user) return <Denied />;
  const [orders, tests, patients, history] = await Promise.all([
    prisma.labOrder.findMany({
      where: { clinicId: user.clinicId },
      include: { patient: true, test: true, results: true, documents: { where: { deletedAt: null } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.labTest.findMany({ where: { clinicId: user.clinicId, active: true }, include: { ranges: true }, orderBy: { name: "asc" } }),
    prisma.patient.findMany({ where: { clinicId: user.clinicId, status: { not: "DECEASED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.labOrder.findMany({
      where: { clinicId: user.clinicId, status: "APPROVED" },
      include: { patient: true, test: true, results: true },
      orderBy: { approvedAt: "desc" },
      take: 30,
    }),
  ]);
  const canCollect = userCan(user, "lab", "UPDATE") || userCan(user, "lab", "CREATE");
  const canResult = userCan(user, "lab", "UPDATE");
  const canApprove = userCan(user, "lab", "APPROVE");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Laboratori</h1>
        <p className="text-sm text-muted-foreground">Kërkesa, mostra, barkodi, rezultatet dhe miratimi.</p>
      </div>
      {(userCan(user, "lab", "CREATE") || userCan(user, "clinical_records", "CREATE")) && patients.length > 0 && tests.length > 0 && (
        <LabForms patients={patients} tests={tests.map((test) => ({ id: test.id, name: test.name }))} canConfigure={userCan(user, "lab", "CREATE")} />
      )}
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Analizat e konfiguruara</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {tests.map((test) => (
            <p key={test.id}>{test.name} · {labCategoryLabel[test.category]} · {test.unit} · {test.ranges.map((range) => `${speciesLabel[range.species]} ${range.low ?? "—"}-${range.high ?? "—"}`).join(", ")}</p>
          ))}
        </CardContent>
      </Card>
      <div className="space-y-3">
        {orders.map((order) => (
          <Card key={order.id} className="border-0 shadow-sm">
            <CardContent className="space-y-2 pt-4 text-sm">
              <p className="font-medium">{order.patient.name} · {order.test.name} · {labStatusLabel[order.status]}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)} · barkodi {order.barcode ?? "ende pa mostër"}</p>
              {order.results.map((result) => (
                <p key={result.id}>{result.analyte}: {result.value} {result.unit} · referenca {result.refLow?.toString() ?? "—"}–{result.refHigh?.toString() ?? "—"} · {result.flag ?? ""}</p>
              ))}
              <LabOrderActions orderId={order.id} status={order.status} unit={order.test.unit} canCollect={canCollect} canResult={canResult} canApprove={canApprove} />
              {order.documents.map((document) => <a key={document.id} className="block text-primary" href={`/api/documents/${document.id}`}>{document.title}</a>)}
              {userCan(user, "lab", "UPDATE") && <DocumentUpload patientId={order.patientId} labOrderId={order.id} />}
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Historiku i rezultateve</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {history.length === 0 && <p className="text-muted-foreground">Nuk ka rezultate të miratuara.</p>}
          {history.map((order) => (
            <p key={order.id}>
              {order.patient.name} · {order.test.name} · {order.approvedAt ? formatDateTime(order.approvedAt) : ""}
              {order.results.map((result) => ` · ${result.analyte} ${result.value} ${result.unit}`).join("")}
            </p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function LabPage() {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}><Body /></Suspense>;
}
