import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(80),
  unit: z.string().min(1).max(20).optional(),
  quantity: z.number().min(0).max(100000),
  priceAll: z.number().min(0).max(10000000),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("pharmacy", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Produkti i magazinës është i paplotë." }, { status: 400 });
  const item = await prisma.inventoryItem.create({
    data: {
      clinicId: auth.user.clinicId,
      name: parsed.data.name,
      unit: parsed.data.unit ?? "copë",
      quantity: parsed.data.quantity,
      priceAll: parsed.data.priceAll,
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "pharmacy",
    resourceId: item.id,
  });
  return NextResponse.json({ item });
}
