import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { speciesLabel } from "@/lib/labels";
import { renderPrescriptionPdf } from "@/lib/prescription-pdf";
import { isClinicalStaff } from "@/lib/clinical";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user)) {
    return NextResponse.json({ error: "Receta hapet vetëm nga stafi klinik." }, { status: 403 });
  }
  const { id } = await context.params;
  const prescription = await prisma.prescription.findFirst({
    where: { id, clinicId: auth.user.clinicId, status: "ISSUED" },
    include: { items: true, patient: { include: { client: true } }, vet: true, clinic: true },
  });
  if (!prescription) return NextResponse.json({ error: "Receta e lëshuar nuk u gjet." }, { status: 404 });

  const pdf = await renderPrescriptionPdf({
    clinic: prescription.clinic,
    patient: {
      name: prescription.patient.name,
      speciesLabel: prescription.patient.speciesName ?? speciesLabel[prescription.patient.species],
      breed: prescription.patient.breed,
      owner: prescription.patient.client.fullName,
    },
    vetName: prescription.vet.fullName,
    issuedAt: prescription.issuedAt ?? prescription.createdAt,
    notes: prescription.notes,
    items: prescription.items,
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="receta-${prescription.patient.name}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
