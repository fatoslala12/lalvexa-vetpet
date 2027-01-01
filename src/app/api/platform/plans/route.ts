import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { MODULES, isPlanCode } from "@/lib/plans";

const moduleIds: Set<string> = new Set(MODULES.map((item) => item.id));

export async function GET() {
  const auth = await authorize("subscriptions", "VIEW", { clinicRequired: false });
  if ("response" in auth) return auth.response;
  const plans = await prisma.planDefinition.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({ plans });
}

const schema = z.object({
  code: z.string(),
  maxUsers: z.number().int().min(1).max(500),
  maxBranches: z.number().int().min(1).max(50),
  storageMb: z.number().int().min(128).max(102400),
  modules: z.array(z.string()).min(1),
});

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const auth = await authorize("subscriptions", "MANAGE", { clinicRequired: false });
  if ("response" in auth) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isPlanCode(parsed.data.code) || parsed.data.modules.some((item) => !moduleIds.has(item))) {
    return NextResponse.json({ error: "Plani është i pavlefshëm." }, { status: 400 });
  }
  const plan = await prisma.planDefinition.update({
    where: { code: parsed.data.code },
    data: {
      maxUsers: parsed.data.maxUsers,
      maxBranches: parsed.data.maxBranches,
      storageMb: parsed.data.storageMb,
      modules: parsed.data.modules,
    },
  });
  await writeAudit({
    actorId: auth.user.id,
    action: "MANAGE",
    resource: "subscriptions",
    resourceId: plan.code,
    meta: { maxUsers: plan.maxUsers, modules: parsed.data.modules },
  });
  return NextResponse.json({ plan });
}
