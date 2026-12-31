import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { userCan } from "@/lib/auth";
import { canApproveClinical } from "@/lib/clinical";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  if (!canApproveClinical(auth.user) && !userCan(auth.user, "invoices", "CREATE")) {
    return NextResponse.json({ error: "Nuk ke leje për ta kaluar vizitën në faturim." }, { status: 403 });
  }

  const { id } = await context.params;
  const visit = await prisma.visit.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { patient: true, charges: { where: { invoiceId: null } } },
  });
  if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  if (visit.charges.length === 0) {
    return NextResponse.json({ error: "Nuk ka shërbime ose produkte për faturim." }, { status: 400 });
  }

  const count = await prisma.invoice.count({ where: { clinicId: auth.user.clinicId } });
  const issuedAt = new Date();
  const invoice = await prisma.invoice.create({
    data: {
      clinicId: auth.user.clinicId,
      clientId: visit.patient.clientId,
      patientId: visit.patientId,
      number: `LV-${issuedAt.getFullYear()}-${String(count + 1).padStart(4, "0")}`,
      status: "ISSUED",
      issuedAt,
      dueAt: new Date(issuedAt.getTime() + 7 * 24 * 60 * 60 * 1000),
      notes: `Nga vizita e ${visit.patient.name}`,
      items: {
        create: visit.charges.map((charge) => {
          const quantity = Number(charge.quantity);
          const whole = Number.isInteger(quantity) && quantity >= 1;
          return {
            description: whole ? charge.description : `${charge.description} × ${charge.quantity.toString()}`,
            quantity: whole ? quantity : 1,
            unitPrice: whole ? charge.unitPrice : Number(charge.unitPrice) * quantity,
          };
        }),
      },
    },
  });
  await prisma.visitCharge.updateMany({
    where: { id: { in: visit.charges.map((charge) => charge.id) } },
    data: { invoiceId: invoice.id },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "invoices",
    resourceId: invoice.id,
    meta: { visitId: visit.id },
  });
  return NextResponse.json({ invoice });
}
