import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { expectedCash, money } from "@/lib/finance";

const schema = z.object({ countedCash: z.number().min(0).max(100000000), note: z.string().max(180).optional() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "APPROVE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mbyllja e kasës është e paplotë." }, { status: 400 });
  const { id } = await context.params;
  const session = await prisma.cashSession.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!session) return NextResponse.json({ error: "Arka nuk u gjet." }, { status: 404 });
  if (session.status !== "OPEN") return NextResponse.json({ error: "Kjo arkë është mbyllur." }, { status: 409 });

  const closed = await prisma.$transaction(async (tx) => {
    const expected = await expectedCash(tx, session.id, Number(session.openingFloat));
    return tx.cashSession.update({
      where: { id: session.id },
      data: {
        status: "CLOSED",
        closedById: auth.user.id,
        closedAt: new Date(),
        countedCash: parsed.data.countedCash,
        expectedCash: expected,
        difference: money(parsed.data.countedCash - expected),
        note: parsed.data.note ?? session.note,
      },
    });
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "UPDATE", resource: "invoices", resourceId: session.id, meta: { cash: "close", difference: Number(closed.difference) } });
  return NextResponse.json({ session: closed });
}
