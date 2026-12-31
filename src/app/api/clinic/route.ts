import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(120),
  nipt: z.string().max(20).optional().nullable(),
  city: z.string().min(2).max(80),
  address: z.string().min(2).max(180),
  phone: z.string().min(5).max(40),
  email: z.string().email(),
  workingHours: z.string().max(400).optional().nullable(),
  notifyEmail: z.boolean(),
  notifySms: z.boolean(),
  notifyAppointments: z.boolean(),
  petShopEnabled: z.boolean().optional(),
  bookingEnabled: z.boolean().optional(),
  bookingAutoConfirm: z.boolean().optional(),
  notifyPush: z.boolean().optional(),
  whatsappEnabled: z.boolean().optional(),
  aiEnabled: z.boolean().optional(),
});

export async function GET() {
  const auth = await authorize("clinic_settings", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const clinic = await prisma.clinic.findUnique({
    where: { id: auth.user.clinicId },
    include: {
      branches: { orderBy: { name: "asc" } },
      rooms: { orderBy: { name: "asc" } },
      services: { orderBy: { name: "asc" } },
      templates: { orderBy: { name: "asc" } },
      users: {
        where: { role: { not: "PET_OWNER" } },
        orderBy: { fullName: "asc" },
        select: { id: true, fullName: true, email: true, role: true, active: true },
      },
      subscription: true,
    },
  });
  return NextResponse.json({ clinic });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("clinic_settings", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e klinikës janë të paplota." }, { status: 400 });
  }

  const clinic = await prisma.clinic.update({
    where: { id: auth.user.clinicId },
    data: {
      name: parsed.data.name,
      nipt: parsed.data.nipt || null,
      city: parsed.data.city,
      address: parsed.data.address,
      phone: parsed.data.phone,
      email: parsed.data.email,
      workingHours: parsed.data.workingHours ? { text: parsed.data.workingHours } : undefined,
      notifyEmail: parsed.data.notifyEmail,
      notifySms: parsed.data.notifySms,
      notifyAppointments: parsed.data.notifyAppointments,
      petShopEnabled: parsed.data.petShopEnabled,
      bookingEnabled: parsed.data.bookingEnabled,
      bookingAutoConfirm: parsed.data.bookingAutoConfirm,
      notifyPush: parsed.data.notifyPush,
      whatsappEnabled: parsed.data.whatsappEnabled,
      aiEnabled: parsed.data.aiEnabled,
    },
  });
  await writeAudit({
    clinicId: clinic.id,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "clinic_settings",
    resourceId: clinic.id,
  });
  return NextResponse.json({ clinic });
}
