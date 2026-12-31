import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/portal";
import { prisma } from "@/lib/prisma";
import { speciesLabel } from "@/lib/labels";
import { renderPrescriptionPdf } from "@/lib/prescription-pdf";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const prescription = await prisma.prescription.findFirst({
    where: {
      id,
      clinicId: auth.user.clinicId,
      status: "ISSUED",
      patient: { clientId: auth.user.clientId },
    },
    include: { items: true, patient: { include: { client: true } }, vet: true, clinic: true },
  });
  if (!prescription) return NextResponse.json({ error: "Receta nuk u gjet." }, { status: 404 });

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
      "Content-Disposition": `attachment; filename="receta-${prescription.patient.name}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
