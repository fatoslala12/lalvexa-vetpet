import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { speciesLabel } from "@/lib/labels";
import { renderLabPdf } from "@/lib/lab-pdf";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorize("lab", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Dokumenti hapet vetëm nga stafi." }, { status: 403 });
  }
  const { id } = await context.params;
  const order = await prisma.labOrder.findFirst({
    where: { id, clinicId: auth.user.clinicId, status: "APPROVED" },
    include: { results: true, patient: { include: { client: true } }, test: true, clinic: true, approvedBy: true },
  });
  if (!order) return NextResponse.json({ error: "Rezultati i miratuar nuk u gjet." }, { status: 404 });
  const pdf = await renderLabPdf({
    clinic: order.clinic,
    patient: {
      name: order.patient.name,
      species: order.patient.speciesName ?? speciesLabel[order.patient.species],
      owner: order.patient.client.fullName,
    },
    testName: order.test.name,
    barcode: order.barcode,
    approvedAt: order.approvedAt,
    approver: order.approvedBy?.fullName ?? null,
    results: order.results.map((row) => ({
      analyte: row.analyte,
      value: row.value,
      unit: row.unit,
      refLow: row.refLow?.toString() ?? null,
      refHigh: row.refHigh?.toString() ?? null,
      flag: row.flag,
    })),
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "EXPORT", resource: "lab", resourceId: order.id, meta: { pdf: true } });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="laborator-${order.barcode ?? order.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
