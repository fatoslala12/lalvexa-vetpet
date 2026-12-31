import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(80),
  category: z.string().min(2).max(40).default("Klinikë"),
  durationMin: z.number().int().min(5).max(480).default(30),
  priceAll: z.number().min(0).max(10000000),
  taxRate: z.number().min(0).max(100).default(0),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Shërbimi është i paplotë." }, { status: 400 });
  const service = await prisma.clinicService.create({
    data: { clinicId: auth.user.clinicId, ...parsed.data },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "invoices", resourceId: service.id, meta: { service: true } });
  return NextResponse.json({ service });
}
