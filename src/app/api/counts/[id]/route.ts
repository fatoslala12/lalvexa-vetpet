import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { adjustLot, StockError } from "@/lib/stock";

const schema = z.object({
  lines: z.array(z.object({ id: z.string(), countedQty: z.number().min(0).max(100000) })).min(1),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Numërimi është i paplotë." }, { status: 400 });
  const { id } = await context.params;
  const count = await prisma.stockCount.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { lines: true },
  });
  if (!count) return NextResponse.json({ error: "Inventarizimi nuk u gjet." }, { status: 404 });
  if (count.status !== "OPEN") return NextResponse.json({ error: "Inventarizimi është mbyllur." }, { status: 409 });

  try {
    await prisma.$transaction(async (tx) => {
      for (const line of parsed.data.lines) {
        const current = count.lines.find((item) => item.id === line.id);
        if (!current) throw new StockError("Një rresht i inventarizimit nuk u gjet.", 404);
        await tx.stockCountLine.update({ where: { id: current.id }, data: { countedQty: line.countedQty } });
        await adjustLot(tx, {
          clinicId: auth.user.clinicId!,
          lotId: current.lotId,
          countedQty: line.countedQty,
          actorId: auth.user.id,
          reason: count.note || "Inventarizim fizik",
          kind: "COUNT",
        });
      }
      await tx.stockCount.update({ where: { id: count.id }, data: { status: "POSTED", postedAt: new Date() } });
    });
    await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "UPDATE", resource: "pharmacy", resourceId: count.id, meta: { count: true } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
