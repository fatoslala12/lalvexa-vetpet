import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  phone: z.string().min(5).max(40),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().max(180).optional(),
  city: z.string().min(2).max(80),
  altContactName: z.string().max(80).optional(),
  altContactPhone: z.string().max(40).optional(),
  preferEmail: z.boolean(),
  preferSms: z.boolean(),
  preferCall: z.boolean(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clients", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat e pronarit janë të paplota." }, { status: 400 });

  const existing = await prisma.client.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!existing) return NextResponse.json({ error: "Pronari nuk u gjet." }, { status: 404 });

  const client = await prisma.client.update({
    where: { id: existing.id },
    data: {
      ...parsed.data,
      email: parsed.data.email || null,
      fullName: `${parsed.data.firstName} ${parsed.data.lastName}`.trim(),
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "clients",
    resourceId: client.id,
  });
  return NextResponse.json({ client });
}
