import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";

export async function GET() {
  const auth = await authorize("platform_clinics", "VIEW", { clinicRequired: false });
  if ("response" in auth) return auth.response;

  const clinics = await prisma.clinic.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      nipt: true,
      email: true,
      subscription: true,
      _count: { select: { users: true, branches: true } },
    },
  });
  return NextResponse.json({ clinics });
}

const schema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(40).regex(/^[a-z0-9-]+$/),
  city: z.string().min(2).max(80),
  address: z.string().min(2).max(180),
  phone: z.string().min(5).max(40),
  email: z.string().email(),
  nipt: z.string().max(20).optional(),
  adminName: z.string().min(2).max(120),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("platform_clinics", "CREATE", { clinicRequired: false });
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e klinikës së re janë të paplota." }, { status: 400 });
  }

  const plan = await prisma.planDefinition.findUnique({ where: { code: "professional" } });
  const clinic = await prisma.clinic.create({
    data: {
      name: parsed.data.name,
      slug: parsed.data.slug,
      city: parsed.data.city,
      address: parsed.data.address,
      phone: parsed.data.phone,
      email: parsed.data.email,
      nipt: parsed.data.nipt,
      modules: plan?.modules ?? ["appointments", "patients", "clients", "clinical", "lab", "pharmacy", "invoices", "reports"],
      subscription: { create: { plan: plan?.name ?? "Professional", status: "TRIAL", seats: plan?.maxUsers ?? 25 } },
      branches: {
        create: { name: "Dega qendrore", address: parsed.data.address, phone: parsed.data.phone },
      },
      users: {
        create: {
          email: parsed.data.adminEmail.toLowerCase(),
          passwordHash: await hashPassword(parsed.data.adminPassword),
          fullName: parsed.data.adminName,
          role: "CLINIC_ADMIN",
        },
      },
    },
  });

  await writeAudit({
    clinicId: clinic.id,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "platform_clinics",
    resourceId: clinic.id,
  });

  return NextResponse.json({ clinic: { id: clinic.id, name: clinic.name } });
}
