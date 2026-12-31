import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(80),
  kind: z.enum(["ANNUAL_CHECK", "VACCINATION", "PERIODIC", "CUSTOM"]).default("CUSTOM"),
  priceAll: z.number().min(0).max(10000000),
  taxRate: z.number().min(0).max(100).default(0),
  serviceIds: z.array(z.string()).min(1).max(12),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Paketa është e paplotë." }, { status: 400 });
  const count = await prisma.clinicService.count({ where: { clinicId: auth.user.clinicId, id: { in: parsed.data.serviceIds } } });
  if (count !== parsed.data.serviceIds.length) return NextResponse.json({ error: "Një shërbim i paketës nuk u gjet." }, { status: 404 });
  const pack = await prisma.servicePackage.create({
    data: {
      clinicId: auth.user.clinicId,
      name: parsed.data.name,
      kind: parsed.data.kind,
      priceAll: parsed.data.priceAll,
      taxRate: parsed.data.taxRate,
      lines: { create: parsed.data.serviceIds.map((serviceId) => ({ serviceId, quantity: 1 })) },
    },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "invoices", resourceId: pack.id, meta: { package: true } });
  return NextResponse.json({ package: pack });
}
