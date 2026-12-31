import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { nextNumber } from "@/lib/finance";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const estimate = await prisma.estimate.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { lines: true },
  });
  if (!estimate) return NextResponse.json({ error: "Preventivi nuk u gjet." }, { status: 404 });
  if (estimate.status === "CONVERTED" || estimate.invoiceId) return NextResponse.json({ error: "Ky preventiv është kthyer në faturë." }, { status: 409 });

  const invoice = await prisma.$transaction(async (tx) => {
    const issuedAt = new Date();
    const created = await tx.invoice.create({
      data: {
        clinicId: auth.user.clinicId!,
        clientId: estimate.clientId,
        patientId: estimate.patientId,
        number: await nextNumber(tx, auth.user.clinicId!, "FT"),
        status: "DRAFT",
        issuedAt,
        dueAt: new Date(issuedAt.getTime() + 7 * 24 * 60 * 60 * 1000),
        discountAmount: estimate.discountAmount,
        fiscalState: "NOT_FISCALIZED",
        notes: `Nga preventivi ${estimate.number}`,
        items: {
          create: estimate.lines.map((line) => {
            const quantity = Number(line.quantity);
            const whole = Number.isInteger(quantity) && quantity >= 1;
            return {
              description: whole ? line.description : `${line.description} × ${line.quantity.toString()}`,
              quantity: whole ? quantity : 1,
              unitPrice: whole ? line.unitPrice : Number(line.unitPrice) * quantity,
              taxRate: line.taxRate,
            };
          }),
        },
      },
    });
    await tx.estimate.update({ where: { id: estimate.id }, data: { status: "CONVERTED", invoiceId: created.id } });
    return created;
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "invoices", resourceId: invoice.id, meta: { estimateId: estimate.id } });
  return NextResponse.json({ invoice });
}
