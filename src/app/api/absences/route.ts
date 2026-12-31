import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  userId: z.string().min(1),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  kind: z.enum(["PUSHIM", "MUNGESË", "TRAJNIM"]),
  reason: z.string().max(180).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mungesa është e paplotë." }, { status: 400 });
  const startsAt = new Date(parsed.data.startsAt);
  const endsAt = new Date(parsed.data.endsAt);
  if (Number.isNaN(startsAt.getTime()) || endsAt <= startsAt) {
    return NextResponse.json({ error: "Intervali i mungesës është i pavlefshëm." }, { status: 400 });
  }
  const vet = await prisma.user.findFirst({ where: { id: parsed.data.userId, clinicId: auth.user.clinicId } });
  if (!vet) return NextResponse.json({ error: "Veterineri nuk u gjet." }, { status: 404 });
  const absence = await prisma.vetAbsence.create({
    data: {
      clinicId: auth.user.clinicId,
      userId: vet.id,
      startsAt,
      endsAt,
      kind: parsed.data.kind,
      reason: parsed.data.reason,
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "appointments",
    resourceId: absence.id,
    meta: { absence: true },
  });
  return NextResponse.json({ absence });
}
