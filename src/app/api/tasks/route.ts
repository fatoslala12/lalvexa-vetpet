import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  dueAt: z.string().optional(),
  assigneeId: z.string().optional(),
  team: z.boolean().optional(),
});

export async function GET() {
  const auth = await authorize("tasks", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const tasks = await prisma.staffTask.findMany({
    where: { clinicId: auth.user.clinicId },
    include: { assignee: { select: { fullName: true } }, comments: true },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ tasks });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("tasks", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Detyra është e paplotë." }, { status: 400 });

  if (parsed.data.assigneeId) {
    const assignee = await prisma.user.findFirst({
      where: { id: parsed.data.assigneeId, clinicId: auth.user.clinicId, active: true, role: { not: "PET_OWNER" } },
    });
    if (!assignee) return NextResponse.json({ error: "Personi i caktuar nuk u gjet." }, { status: 404 });
  }

  const dueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
  const task = await prisma.staffTask.create({
    data: {
      clinicId: auth.user.clinicId,
      title: parsed.data.title,
      description: parsed.data.description ?? "",
      priority: parsed.data.priority ?? "NORMAL",
      dueAt: dueAt && !Number.isNaN(dueAt.getTime()) ? dueAt : null,
      assigneeId: parsed.data.team ? null : parsed.data.assigneeId || auth.user.id,
      team: Boolean(parsed.data.team),
      createdById: auth.user.id,
      events: { create: { actorId: auth.user.id, action: "CREATE", detail: "Detyra u krijua." } },
    },
  });
  return NextResponse.json({ task });
}
