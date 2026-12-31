import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { authorize } from "@/lib/access";
import { userCan } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  status: z.enum(["SCHEDULED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  const user = auth.user;
  if (!user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Statusi është i pavlefshëm." }, { status: 400 });
  }

  if (parsed.data.status === "COMPLETED" && !userCan(user, "appointments", "APPROVE") && user.role !== "VET") {
    await writeAudit({
      clinicId: user.clinicId,
      actorId: user.id,
      action: "DENY",
      resource: "appointments",
      resourceId: id,
      meta: { permission: "APPROVE" },
    });
    return NextResponse.json({ error: "Nuk ke leje për ta mbyllur takimin." }, { status: 403 });
  }

  const existing = await prisma.appointment.findFirst({
    where: { id, clinicId: user.clinicId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Takimi nuk u gjet." }, { status: 404 });
  }

  const appointment = await prisma.appointment.update({
    where: { id: existing.id },
    data: { status: parsed.data.status },
  });
  await writeAudit({
    clinicId: user.clinicId,
    actorId: user.id,
    action: parsed.data.status === "COMPLETED" ? "APPROVE" : "UPDATE",
    resource: "appointments",
    resourceId: appointment.id,
    meta: { status: parsed.data.status },
  });

  return NextResponse.json({ appointment });
}
