import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED"]).optional(),
  comment: z.string().min(2).max(500).optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("tasks", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ndryshimi është i pavlefshëm." }, { status: 400 });
  const { id } = await context.params;
  const task = await prisma.staffTask.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!task) return NextResponse.json({ error: "Detyra nuk u gjet." }, { status: 404 });

  if (parsed.data.status && parsed.data.status !== task.status) {
    await prisma.staffTask.update({ where: { id: task.id }, data: { status: parsed.data.status } });
    await prisma.taskEvent.create({
      data: { taskId: task.id, actorId: auth.user.id, action: "STATUS", detail: `${task.status} → ${parsed.data.status}` },
    });
  }
  if (parsed.data.comment) {
    await prisma.taskComment.create({ data: { taskId: task.id, authorId: auth.user.id, body: parsed.data.comment } });
    await prisma.taskEvent.create({
      data: { taskId: task.id, actorId: auth.user.id, action: "COMMENT", detail: "U shtua një koment." },
    });
  }
  return NextResponse.json({ ok: true });
}
