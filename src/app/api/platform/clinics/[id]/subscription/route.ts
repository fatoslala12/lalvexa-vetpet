import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  plan: z.string().min(2).max(40),
  status: z.enum(["TRIAL", "ACTIVE", "PAST_DUE", "CANCELLED"]),
  seats: z.number().int().min(1).max(200),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("subscriptions", "MANAGE", { clinicRequired: false });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e abonimit janë të pavlefshme." }, { status: 400 });
  }

  const clinic = await prisma.clinic.findUnique({ where: { id } });
  if (!clinic) return NextResponse.json({ error: "Klinika nuk u gjet." }, { status: 404 });

  const subscription = await prisma.subscription.upsert({
    where: { clinicId: clinic.id },
    update: parsed.data,
    create: { clinicId: clinic.id, ...parsed.data },
  });
  await writeAudit({
    clinicId: clinic.id,
    actorId: auth.user.id,
    action: "MANAGE",
    resource: "subscriptions",
    resourceId: subscription.id,
    meta: parsed.data,
  });
  return NextResponse.json({ subscription });
}
