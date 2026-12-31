import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional().or(z.literal("")),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const pharmacy = await authorize("pharmacy", "CREATE");
  const finance = "response" in pharmacy ? await authorize("invoices", "UPDATE") : pharmacy;
  const auth = "response" in pharmacy && !("response" in finance) ? finance : pharmacy;
  if ("response" in auth) return auth.response;
  if ("response" in pharmacy && !userCan(auth.user, "invoices", "UPDATE") && !userCan(auth.user, "pharmacy", "CREATE")) {
    return NextResponse.json({ error: "Nuk ke leje për furnitorët." }, { status: 403 });
  }
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Furnitori është i paplotë." }, { status: 400 });
  const supplier = await prisma.supplier.create({
    data: {
      clinicId: auth.user.clinicId,
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
    },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "pharmacy", resourceId: supplier.id, meta: { supplier: true } });
  return NextResponse.json({ supplier });
}
