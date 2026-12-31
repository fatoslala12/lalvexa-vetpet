import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { resolveBranchId, StockError } from "@/lib/stock";

const schema = z.object({
  branchId: z.string().optional(),
  openingFloat: z.number().min(0).max(100000000),
  note: z.string().max(180).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "APPROVE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Hapja e kasës është e paplotë." }, { status: 400 });
  try {
    const branchId = await resolveBranchId(auth.user.clinicId, parsed.data.branchId);
    const open = await prisma.cashSession.findFirst({ where: { clinicId: auth.user.clinicId, branchId, status: "OPEN" } });
    if (open) return NextResponse.json({ error: "Kasa e kësaj dege është e hapur." }, { status: 409 });
    const session = await prisma.cashSession.create({
      data: {
        clinicId: auth.user.clinicId,
        branchId,
        openedById: auth.user.id,
        openingFloat: parsed.data.openingFloat,
        note: parsed.data.note ?? "",
      },
    });
    await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "invoices", resourceId: session.id, meta: { cash: "open" } });
    return NextResponse.json({ session });
  } catch (error) {
    if (error instanceof StockError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
