import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("invoices", "APPROVE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({
    where: { id, clinicId: auth.user.clinicId },
  });
  if (!invoice) return NextResponse.json({ error: "Fatura nuk u gjet." }, { status: 404 });
  if (invoice.status === "PAID" || invoice.status === "VOID") {
    return NextResponse.json({ error: "Kjo faturë nuk mund të miratohet si e paguar." }, { status: 400 });
  }

  const updated = await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: "PAID", paidAt: new Date() },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "APPROVE",
    resource: "invoices",
    resourceId: updated.id,
  });
  return NextResponse.json({ invoice: updated });
}
