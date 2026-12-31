import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({
  status: z.enum(["ADMITTED", "MONITORING", "TREATMENT", "RECOVERY", "READY_DISCHARGE", "DISCHARGED"]).optional(),
  cageId: z.string().nullable().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për tabelën e hospitalizimit." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Lëvizja në tabelë është e pavlefshme." }, { status: 400 });
  const { id } = await context.params;
  const stay = await prisma.hospitalization.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!stay) return NextResponse.json({ error: "Hospitalizimi nuk u gjet." }, { status: 404 });

  const cageId = parsed.data.cageId === undefined ? stay.cageId : parsed.data.cageId;
  if (cageId && parsed.data.status !== "DISCHARGED") {
    const cage = await prisma.cage.findFirst({
      where: { id: cageId, clinicId: auth.user.clinicId, active: true },
      include: { stays: { where: { status: { not: "DISCHARGED" }, id: { not: stay.id } } } },
    });
    if (!cage) return NextResponse.json({ error: "Kafazi nuk u gjet." }, { status: 404 });
    if (cage.stays.length >= cage.capacity) return NextResponse.json({ error: "Kafazi nuk ka kapacitet të lirë." }, { status: 409 });
    if (cage.roomId) {
      const room = await prisma.room.findFirst({ where: { id: cage.roomId, clinicId: auth.user.clinicId } });
      const occupied = await prisma.hospitalization.count({
        where: {
          clinicId: auth.user.clinicId,
          status: { not: "DISCHARGED" },
          id: { not: stay.id },
          cage: { roomId: cage.roomId },
        },
      });
      if (room && occupied >= room.capacity) return NextResponse.json({ error: "Dhoma nuk ka kapacitet të lirë." }, { status: 409 });
    }
  }

  const status = parsed.data.status ?? stay.status;
  const updated = await prisma.hospitalization.update({
    where: { id: stay.id },
    data: {
      status,
      cageId: status === "DISCHARGED" ? null : cageId,
      dischargedAt: status === "DISCHARGED" ? new Date() : null,
    },
  });
  if (status === "DISCHARGED") {
    const open = await prisma.hospitalization.count({
      where: { patientId: stay.patientId, clinicId: auth.user.clinicId, status: { not: "DISCHARGED" } },
    });
    if (open === 0) await prisma.patient.update({ where: { id: stay.patientId }, data: { status: "ACTIVE" } });
  }
  return NextResponse.json({ stay: updated });
}
