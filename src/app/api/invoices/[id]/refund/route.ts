import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { FinanceError, recordRefund } from "@/lib/finance";

const schema = z.object({
  amount: z.number().positive().max(100000000),
  method: z.enum(["CASH", "CARD", "TRANSFER", "OTHER"]),
  reason: z.string().min(3).max(180),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "APPROVE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Rimbursimi është i paplotë." }, { status: 400 });
  const { id } = await context.params;
  try {
    const result = await prisma.$transaction((tx) =>
      recordRefund(tx, { clinicId: auth.user.clinicId!, invoiceId: id, actorId: auth.user.id, ...parsed.data }),
    );
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "APPROVE",
      resource: "invoices",
      resourceId: id,
      meta: { refund: Number(result.refund.amount), reason: parsed.data.reason },
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof FinanceError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
