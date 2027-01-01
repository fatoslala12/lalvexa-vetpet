import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";

const roles = ["CLINIC_ADMIN", "CLINIC_DIRECTOR", "VET", "VET_ASSISTANT", "RECEPTION", "FINANCE", "PHARMACIST", "LAB_TECH"] as const;

const schema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(roles),
  phone: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("staff", "MANAGE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e stafit janë të paplota." }, { status: 400 });
  }

  const clinic = await prisma.clinic.findUnique({
    where: { id: auth.user.clinicId },
    include: { subscription: true },
  });
  const seats = clinic?.subscription?.seats ?? 8;
  const used = await prisma.user.count({
    where: { clinicId: auth.user.clinicId, role: { not: "PET_OWNER" }, active: true },
  });
  if (used >= seats) {
    return NextResponse.json({ error: `Plani lejon deri në ${seats} përdorues stafi.` }, { status: 403 });
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return NextResponse.json({ error: "Ky email është i zënë." }, { status: 409 });

  const user = await prisma.user.create({
    data: {
      clinicId: auth.user.clinicId,
      email,
      fullName: parsed.data.fullName,
      role: parsed.data.role,
      phone: parsed.data.phone,
      passwordHash: await hashPassword(parsed.data.password),
    },
    select: { id: true, fullName: true, email: true, role: true },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "staff",
    resourceId: user.id,
  });
  return NextResponse.json({ user });
}
