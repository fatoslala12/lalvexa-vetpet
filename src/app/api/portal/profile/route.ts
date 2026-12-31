import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/csrf";
import { requireOwnerApi } from "@/lib/portal";
import { prisma } from "@/lib/prisma";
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

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat personale janë të paplota." }, { status: 400 });

  const client = await prisma.client.findFirst({ where: { id: auth.user.clientId, clinicId: auth.user.clinicId } });
  if (!client) return NextResponse.json({ error: "Llogaria nuk u gjet." }, { status: 404 });

  const updated = await prisma.client.update({
    where: { id: client.id },
    data: {
      ...parsed.data,
      email: parsed.data.email || null,
      fullName: `${parsed.data.firstName} ${parsed.data.lastName}`.trim(),
    },
  });
  await prisma.user.update({
    where: { id: auth.user.id },
    data: { fullName: updated.fullName, phone: updated.phone },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "clients",
    resourceId: client.id,
    meta: { portal: true },
  });
  return NextResponse.json({ client: updated });
}
