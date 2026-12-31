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
  city: z.string().min(2).max(80),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().max(180).optional(),
  altContactName: z.string().max(80).optional(),
  altContactPhone: z.string().max(40).optional(),
  preferEmail: z.boolean().optional(),
  preferSms: z.boolean().optional(),
  preferCall: z.boolean().optional(),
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

  const duplicate = await prisma.client.findFirst({
    where: { clinicId: auth.user.clinicId, phone: parsed.data.phone },
  });
  if (duplicate) return NextResponse.json({ error: "Ky numër telefoni është i regjistruar." }, { status: 409 });

  const client = await prisma.client.create({
    data: {
      clinicId: auth.user.clinicId,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      fullName: `${parsed.data.firstName} ${parsed.data.lastName}`.trim(),
      phone: parsed.data.phone,
      city: parsed.data.city,
      email: parsed.data.email || null,
      address: parsed.data.address,
      altContactName: parsed.data.altContactName,
      altContactPhone: parsed.data.altContactPhone,
      preferEmail: parsed.data.preferEmail ?? true,
      preferSms: parsed.data.preferSms ?? false,
      preferCall: parsed.data.preferCall ?? true,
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
