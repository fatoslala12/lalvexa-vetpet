import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { confirmBooking } from "@/lib/booking";
import { writeAudit } from "@/lib/audit";

const schema = z.object({ action: z.enum(["confirm", "decline"]) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Veprimi mungon." }, { status: 400 });
  const { id } = await context.params;

  if (parsed.data.action === "decline") {
    const updated = await prisma.bookingRequest.updateMany({
      where: { id, clinicId: auth.user.clinicId, status: "PENDING" },
      data: { status: "DECLINED" },
    });
    if (updated.count === 0) return NextResponse.json({ error: "Kërkesa nuk u gjet." }, { status: 404 });
    return NextResponse.json({ ok: true });
  }

  const result = await confirmBooking(id, auth.user.clinicId);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "appointments",
    resourceId: result.appointment.id,
    meta: { booking: true },
  });
  return NextResponse.json({ ok: true, appointmentId: result.appointment.id });
}
