import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { openCashSession } from "@/lib/finance";

const schema = z.object({
  supplierId: z.string().optional(),
  category: z.string().min(2).max(40),
  description: z.string().min(2).max(120),
  amount: z.number().positive().max(100000000),
  method: z.enum(["CASH", "CARD", "TRANSFER", "OTHER"]),
  notes: z.string().max(180).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Shpenzimi është i paplotë." }, { status: 400 });
  if (parsed.data.supplierId) {
    const supplier = await prisma.supplier.findFirst({ where: { id: parsed.data.supplierId, clinicId: auth.user.clinicId } });
    if (!supplier) return NextResponse.json({ error: "Furnitori nuk u gjet." }, { status: 404 });
  }
  try {
    const expense = await prisma.$transaction(async (tx) => {
      let cashSessionId: string | undefined;
      if (parsed.data.method === "CASH") {
        const session = await openCashSession(tx, auth.user.clinicId!);
        if (!session) throw new Error("CASH");
        cashSessionId = session.id;
      }
      return tx.expense.create({
        data: {
          clinicId: auth.user.clinicId!,
          supplierId: parsed.data.supplierId,
          actorId: auth.user.id,
          cashSessionId,
          category: parsed.data.category,
          description: parsed.data.description,
          amount: parsed.data.amount,
          method: parsed.data.method,
          notes: parsed.data.notes ?? "",
        },
      });
    });
    await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "invoices", resourceId: expense.id, meta: { expense: true, amount: parsed.data.amount } });
    return NextResponse.json({ expense });
  } catch (error) {
    if (error instanceof Error && error.message === "CASH") {
      return NextResponse.json({ error: "Hap kasën para shpenzimit cash." }, { status: 409 });
    }
    throw error;
  }
}
