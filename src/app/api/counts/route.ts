import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { resolveBranchId, StockError } from "@/lib/stock";

const schema = z.object({ branchId: z.string().optional(), note: z.string().max(180).optional() });

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Inventarizimi është i pavlefshëm." }, { status: 400 });
  try {
    const branchId = await resolveBranchId(auth.user.clinicId, parsed.data.branchId);
    const lots = await prisma.stockLot.findMany({ where: { clinicId: auth.user.clinicId, branchId } });
    const count = await prisma.stockCount.create({
      data: {
        clinicId: auth.user.clinicId,
        branchId,
        actorId: auth.user.id,
        note: parsed.data.note ?? "Inventarizim fizik",
        lines: { create: lots.map((lot) => ({ lotId: lot.id, expectedQty: lot.quantity, countedQty: lot.quantity })) },
      },
      include: { lines: true },
    });
    return NextResponse.json({ count });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
