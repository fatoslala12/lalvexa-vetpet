import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({
  patientId: z.string().min(1),
  surgeonId: z.string().min(1),
  roomId: z.string().optional(),
  procedureName: z.string().min(3).max(120),
  plannedAt: z.string().min(1),
  team: z.array(z.object({ userId: z.string(), duty: z.string().min(2).max(40) })).max(8).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për planifikimin e kirurgjisë." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Planifikimi i ndërhyrjes është i paplotë." }, { status: 400 });

  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  const surgeon = await prisma.user.findFirst({
    where: { id: parsed.data.surgeonId, clinicId: auth.user.clinicId, active: true, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } },
  });
  if (!patient || !surgeon) return NextResponse.json({ error: "Kafsha ose kirurgu nuk u gjet." }, { status: 404 });
  if (parsed.data.roomId) {
    const room = await prisma.room.findFirst({ where: { id: parsed.data.roomId, clinicId: auth.user.clinicId, active: true } });
    if (!room) return NextResponse.json({ error: "Salla nuk u gjet." }, { status: 404 });
  }
  const teamIds = [...new Set(parsed.data.team?.map((member) => member.userId) ?? [])];
  if (teamIds.length) {
    const members = await prisma.user.count({
      where: { id: { in: teamIds }, clinicId: auth.user.clinicId, active: true, role: { not: "PET_OWNER" } },
    });
    if (members !== teamIds.length) return NextResponse.json({ error: "Një anëtar i ekipit nuk u gjet." }, { status: 404 });
  }

  const surgery = await prisma.surgery.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      surgeonId: surgeon.id,
      roomId: parsed.data.roomId,
      procedureName: parsed.data.procedureName,
      plannedAt: new Date(parsed.data.plannedAt),
      team: parsed.data.team?.length ? { create: parsed.data.team } : undefined,
    },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "clinical_records", resourceId: surgery.id, meta: { surgery: true } });
  return NextResponse.json({ surgery });
}
