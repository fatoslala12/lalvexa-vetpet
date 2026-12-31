import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({
  patientId: z.string().min(1),
  cageId: z.string().optional(),
  reason: z.string().min(3).max(240),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për pranimin në stacionar." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pranimi është i paplotë." }, { status: 400 });
  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  if (parsed.data.cageId) {
    const cage = await prisma.cage.findFirst({
      where: { id: parsed.data.cageId, clinicId: auth.user.clinicId, active: true },
      include: { stays: { where: { status: { not: "DISCHARGED" } } } },
    });
    if (!cage) return NextResponse.json({ error: "Kafazi nuk u gjet." }, { status: 404 });
    if (cage.stays.length >= cage.capacity) return NextResponse.json({ error: "Kafazi nuk ka kapacitet të lirë." }, { status: 409 });
    if (cage.roomId) {
      const room = await prisma.room.findFirst({ where: { id: cage.roomId, clinicId: auth.user.clinicId } });
      const occupied = await prisma.hospitalization.count({
        where: { clinicId: auth.user.clinicId, status: { not: "DISCHARGED" }, cage: { roomId: cage.roomId } },
      });
      if (room && occupied >= room.capacity) return NextResponse.json({ error: "Dhoma nuk ka kapacitet të lirë." }, { status: 409 });
    }
  }

  const stay = await prisma.hospitalization.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      cageId: parsed.data.cageId,
      vetId: auth.user.id,
      reason: parsed.data.reason,
      status: "ADMITTED",
    },
  });
  await prisma.patient.update({ where: { id: patient.id }, data: { status: "HOSPITALIZED" } });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "clinical_records", resourceId: stay.id, meta: { hospital: true } });
  return NextResponse.json({ stay });
}
