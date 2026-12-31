import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  patientId: z.string().min(1),
  vetId: z.string().optional(),
  serviceId: z.string().optional(),
  preferredAt: z.string().optional(),
  priority: z.number().int().min(0).max(9).optional(),
  notes: z.string().max(240).optional(),
});

export async function GET() {
  const auth = await authorize("appointments", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 });
  }
  const entries = await prisma.waitlistEntry.findMany({
    where: { clinicId: auth.user.clinicId, status: "OPEN" },
    include: { patient: { include: { client: true } }, vet: true, service: true },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ entries });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Lista e pritjes është e paplotë." }, { status: 400 });

  const patient = await prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } });
  if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  const entry = await prisma.waitlistEntry.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      vetId: parsed.data.vetId,
      serviceId: parsed.data.serviceId,
      preferredAt: parsed.data.preferredAt ? new Date(parsed.data.preferredAt) : null,
      priority: parsed.data.priority ?? 0,
      notes: parsed.data.notes,
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "appointments",
    resourceId: entry.id,
    meta: { waitlist: true },
  });
  return NextResponse.json({ entry });
}
