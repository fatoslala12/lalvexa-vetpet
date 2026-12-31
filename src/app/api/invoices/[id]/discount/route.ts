import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { invoiceBalance } from "@/lib/finance";

const schema = z.object({
  discountAmount: z.number().min(0).max(100000000),
  reason: z.string().min(3).max(180),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "APPROVE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Zbritja kërkon leje dhe arsye." }, { status: 400 });
  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({ where: { id, clinicId: auth.user.clinicId }, include: { items: true } });
  if (!invoice) return NextResponse.json({ error: "Fatura nuk u gjet." }, { status: 404 });
  if (Number(invoice.paidAmount) > 0) return NextResponse.json({ error: "Zbritja lejohet vetëm para pagesës." }, { status: 409 });
  const gross = invoiceBalance({ ...invoice, discountAmount: 0 }).total;
  if (parsed.data.discountAmount - gross > 0.009) return NextResponse.json({ error: "Zbritja e kalon totalin." }, { status: 400 });
  const updated = await prisma.invoice.update({
    where: { id: invoice.id },
    data: { discountAmount: parsed.data.discountAmount },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "APPROVE",
    resource: "invoices",
    resourceId: id,
    meta: { discount: parsed.data.discountAmount, reason: parsed.data.reason },
  });
  return NextResponse.json({ invoice: updated });
}
