import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { MODULES, isPlanCode, parseModules } from "@/lib/plans";

const moduleIds: Set<string> = new Set(MODULES.map((item) => item.id));

const schema = z.object({
  active: z.boolean().optional(),
  plan: z.string().optional(),
  status: z.enum(["TRIAL", "ACTIVE", "PAST_DUE", "CANCELLED"]).optional(),
  seats: z.number().int().min(1).max(500).optional(),
  renewsAt: z.string().datetime().nullable().optional(),
  modules: z.array(z.string()).optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("platform_clinics", "MANAGE", { clinicRequired: false });
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e klinikës janë të pavlefshme." }, { status: 400 });
  }
  if (parsed.data.plan && !isPlanCode(parsed.data.plan)) {
    return NextResponse.json({ error: "Plani nuk njihet." }, { status: 400 });
  }
  if (parsed.data.modules?.some((item) => !moduleIds.has(item))) {
    return NextResponse.json({ error: "Moduli nuk njihet." }, { status: 400 });
  }

  const clinic = await prisma.clinic.findUnique({ where: { id }, include: { subscription: true } });
  if (!clinic) return NextResponse.json({ error: "Klinika nuk u gjet." }, { status: 404 });

  const plan = parsed.data.plan ? await prisma.planDefinition.findUnique({ where: { code: parsed.data.plan } }) : null;
  if (parsed.data.plan && !plan) return NextResponse.json({ error: "Plani nuk është konfiguruar." }, { status: 400 });

  const modules = parsed.data.modules ?? (plan ? parseModules(plan.modules) : undefined);
  const updated = await prisma.clinic.update({
    where: { id },
    data: {
      active: parsed.data.active,
      modules,
    },
  });

  if (parsed.data.plan || parsed.data.status || parsed.data.seats || parsed.data.renewsAt !== undefined) {
    await prisma.subscription.upsert({
      where: { clinicId: id },
      update: {
        plan: plan?.name ?? undefined,
        status: parsed.data.status,
        seats: parsed.data.seats ?? plan?.maxUsers,
        renewsAt: parsed.data.renewsAt === undefined ? undefined : parsed.data.renewsAt ? new Date(parsed.data.renewsAt) : null,
      },
      create: {
        clinicId: id,
        plan: plan?.name ?? "Professional",
        status: parsed.data.status ?? "TRIAL",
        seats: parsed.data.seats ?? plan?.maxUsers ?? 8,
        renewsAt: parsed.data.renewsAt ? new Date(parsed.data.renewsAt) : null,
      },
    });
  }

  await writeAudit({
    clinicId: id,
    actorId: auth.user.id,
    action: "MANAGE",
    resource: "platform_clinics",
    resourceId: id,
    meta: parsed.data,
  });
  return NextResponse.json({ clinic: { id: updated.id, active: updated.active } });
}
