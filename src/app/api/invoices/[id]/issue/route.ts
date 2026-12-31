import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!invoice) return NextResponse.json({ error: "Fatura nuk u gjet." }, { status: 404 });
  if (invoice.status !== "DRAFT") return NextResponse.json({ error: "Vetëm drafti mund të lëshohet." }, { status: 409 });
  const updated = await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: "ISSUED", issuedAt: new Date(), fiscalState: "NOT_FISCALIZED" },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "UPDATE", resource: "invoices", resourceId: id, meta: { issued: true } });
  return NextResponse.json({ invoice: updated });
}
