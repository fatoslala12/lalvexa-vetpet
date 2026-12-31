import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { issueStock, receiveStock, resolveBranchId, StockError } from "@/lib/stock";

const schema = z.object({
  itemId: z.string().min(1),
  branchId: z.string().optional(),
  kind: z.enum(["IN", "OUT"]),
  quantity: z.number().positive().max(100000),
  lotNumber: z.string().max(40).optional(),
  expiresAt: z.string().optional(),
  reason: z.string().min(3).max(180),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Lëvizja e magazinës është e paplotë." }, { status: 400 });

  try {
    const branchId = await resolveBranchId(auth.user.clinicId, parsed.data.branchId);
    await prisma.$transaction(async (tx) => {
      if (parsed.data.kind === "IN") {
        await receiveStock(tx, {
          clinicId: auth.user.clinicId!,
          itemId: parsed.data.itemId,
          branchId,
          lotNumber: parsed.data.lotNumber ?? "LOT-HYRJE",
          expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
          quantity: parsed.data.quantity,
          actorId: auth.user.id,
          reason: parsed.data.reason,
        });
        return;
      }
      await issueStock(tx, {
        clinicId: auth.user.clinicId!,
        itemId: parsed.data.itemId,
        branchId,
        quantity: parsed.data.quantity,
        actorId: auth.user.id,
        reason: parsed.data.reason,
        kind: "OUT",
      });
    });
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "UPDATE",
      resource: "pharmacy",
      resourceId: parsed.data.itemId,
      meta: { kind: parsed.data.kind, quantity: parsed.data.quantity },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
