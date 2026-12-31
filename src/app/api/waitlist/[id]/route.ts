import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";

const schema = z.object({
  status: z.enum(["OPEN", "BOOKED", "CANCELLED"]).optional(),
  priority: z.number().int().min(0).max(9).optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ndryshimi është i pavlefshëm." }, { status: 400 });
  const existing = await prisma.waitlistEntry.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!existing) return NextResponse.json({ error: "Regjistrimi nuk u gjet." }, { status: 404 });
  const entry = await prisma.waitlistEntry.update({
    where: { id: existing.id },
    data: {
      status: parsed.data.status ?? existing.status,
      priority: parsed.data.priority ?? existing.priority,
    },
  });
  return NextResponse.json({ entry });
}
