import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  userId: z.string().min(1),
  weekday: z.number().int().min(1).max(7),
  startMin: z.number().int().min(0).max(24 * 60),
  endMin: z.number().int().min(0).max(24 * 60),
  branchId: z.string().optional(),
});

export async function GET() {
  const auth = await authorize("appointments", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 });
  }
  const [hours, absences] = await Promise.all([
    prisma.vetHours.findMany({ where: { clinicId: auth.user.clinicId }, include: { user: true }, orderBy: [{ userId: "asc" }, { weekday: "asc" }] }),
    prisma.vetAbsence.findMany({ where: { clinicId: auth.user.clinicId }, include: { user: true }, orderBy: { startsAt: "asc" } }),
  ]);
  return NextResponse.json({ hours, absences });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.endMin <= parsed.data.startMin) {
    return NextResponse.json({ error: "Orari i veterinerit është i pavlefshëm." }, { status: 400 });
  }
  const vet = await prisma.user.findFirst({ where: { id: parsed.data.userId, clinicId: auth.user.clinicId } });
  if (!vet) return NextResponse.json({ error: "Veterineri nuk u gjet." }, { status: 404 });

  await prisma.vetHours.deleteMany({
    where: { clinicId: auth.user.clinicId, userId: vet.id, weekday: parsed.data.weekday },
  });
  const hours = await prisma.vetHours.create({
    data: {
      clinicId: auth.user.clinicId,
      userId: vet.id,
      weekday: parsed.data.weekday,
      startMin: parsed.data.startMin,
      endMin: parsed.data.endMin,
      branchId: parsed.data.branchId,
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "appointments",
    resourceId: hours.id,
    meta: { schedule: true },
  });
  return NextResponse.json({ hours });
}
