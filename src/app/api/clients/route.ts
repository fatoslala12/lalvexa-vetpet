import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(5).max(40),
  city: z.string().min(2).max(80),
  email: z.string().email().optional().or(z.literal("")),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("clients", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e pronarit janë të paplota." }, { status: 400 });
  }

  const client = await prisma.client.create({
    data: {
      clinicId: auth.user.clinicId,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      city: parsed.data.city,
      email: parsed.data.email || null,
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clients",
    resourceId: client.id,
  });
  return NextResponse.json({ client });
}
