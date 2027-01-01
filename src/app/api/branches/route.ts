import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(80),
  address: z.string().min(2).max(180),
  phone: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const created = await authorize("branches", "MANAGE");
  if ("response" in created) return created.response;
  return createBranch(request, created.user.clinicId, created.user.id);
}

async function createBranch(request: Request, clinicId: string | null, actorId: string) {
  if (!clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Të dhënat e degës janë të paplota." }, { status: 400 });
  }
  const [count, clinic] = await Promise.all([
    prisma.branch.count({ where: { clinicId, active: true } }),
    prisma.clinic.findUnique({ where: { id: clinicId }, include: { subscription: true } }),
  ]);
  const plan = clinic?.subscription?.plan
    ? await prisma.planDefinition.findFirst({ where: { name: clinic.subscription.plan } })
    : null;
  if (plan && count >= plan.maxBranches) {
    return NextResponse.json({ error: `Plani lejon deri në ${plan.maxBranches} degë.` }, { status: 403 });
  }
  const branch = await prisma.branch.create({
    data: { clinicId, name: parsed.data.name, address: parsed.data.address, phone: parsed.data.phone },
  });
  await writeAudit({
    clinicId,
    actorId,
    action: "CREATE",
    resource: "branches",
    resourceId: branch.id,
  });
  return NextResponse.json({ branch });
}
