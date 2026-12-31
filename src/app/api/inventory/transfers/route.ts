import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { StockError, transferStock } from "@/lib/stock";

const schema = z.object({
  itemId: z.string().min(1),
  lotId: z.string().min(1),
  fromBranchId: z.string().min(1),
  toBranchId: z.string().min(1),
  quantity: z.number().positive().max(100000),
  reason: z.string().min(3).max(180),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Transferimi është i paplotë." }, { status: 400 });
  const branches = await prisma.branch.count({
    where: { clinicId: auth.user.clinicId, id: { in: [parsed.data.fromBranchId, parsed.data.toBranchId] } },
  });
  if (branches !== 2) return NextResponse.json({ error: "Degët e transferimit nuk u gjetën." }, { status: 404 });

  try {
    await prisma.$transaction((tx) =>
      transferStock(tx, {
        clinicId: auth.user.clinicId!,
        itemId: parsed.data.itemId,
        fromBranchId: parsed.data.fromBranchId,
        toBranchId: parsed.data.toBranchId,
        lotId: parsed.data.lotId,
        quantity: parsed.data.quantity,
        actorId: auth.user.id,
        reason: parsed.data.reason,
      }),
    );
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "UPDATE",
      resource: "pharmacy",
      resourceId: parsed.data.itemId,
      meta: { transfer: true, quantity: parsed.data.quantity },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
