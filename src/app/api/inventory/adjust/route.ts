import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { adjustLot, StockError } from "@/lib/stock";

const schema = z.object({
  lotId: z.string().min(1),
  countedQty: z.number().min(0).max(100000),
  reason: z.string().min(3).max(180),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Korrigjimi është i paplotë." }, { status: 400 });
  try {
    const result = await prisma.$transaction((tx) =>
      adjustLot(tx, {
        clinicId: auth.user.clinicId!,
        lotId: parsed.data.lotId,
        countedQty: parsed.data.countedQty,
        actorId: auth.user.id,
        reason: parsed.data.reason,
      }),
    );
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "UPDATE",
      resource: "pharmacy",
      resourceId: parsed.data.lotId,
      meta: { adjust: true, delta: result.delta, reason: parsed.data.reason },
    });
    return NextResponse.json({ result });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
