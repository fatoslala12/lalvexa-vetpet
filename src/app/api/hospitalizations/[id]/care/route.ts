import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("task"), title: z.string().min(3).max(120), assigneeId: z.string().optional(), dueAt: z.string().optional() }),
  z.object({ kind: z.literal("taskDone"), taskId: z.string() }),
  z.object({ kind: z.literal("plan"), medication: z.string().min(2).max(80), dose: z.string().min(1).max(40), schedule: z.string().min(2).max(80) }),
  z.object({
    kind: z.literal("administration"),
    planId: z.string().optional(),
    medication: z.string().min(2).max(80),
    quantity: z.number().positive().max(10000),
    unit: z.string().min(1).max(20),
    administeredAt: z.string().optional(),
  }),
]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për kujdesin e stacionarit." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Regjistrimi i kujdesit është i paplotë." }, { status: 400 });
  const { id } = await context.params;
  const stay = await prisma.hospitalization.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!stay) return NextResponse.json({ error: "Hospitalizimi nuk u gjet." }, { status: 404 });
  if (stay.status === "DISCHARGED") return NextResponse.json({ error: "Kafsha ka dalë nga klinika." }, { status: 409 });

  if (parsed.data.kind === "task") {
    if (parsed.data.assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: { id: parsed.data.assigneeId, clinicId: auth.user.clinicId, active: true, role: { not: "PET_OWNER" } },
      });
      if (!assignee) return NextResponse.json({ error: "Personeli i caktuar nuk u gjet." }, { status: 404 });
    }
    const task = await prisma.hospitalTask.create({
      data: {
        clinicId: auth.user.clinicId,
        hospitalizationId: stay.id,
        title: parsed.data.title,
        assigneeId: parsed.data.assigneeId,
        dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
      },
    });
    return NextResponse.json({ task });
  }
  if (parsed.data.kind === "taskDone") {
    const task = await prisma.hospitalTask.findFirst({ where: { id: parsed.data.taskId, hospitalizationId: stay.id, clinicId: auth.user.clinicId } });
    if (!task) return NextResponse.json({ error: "Detyra nuk u gjet." }, { status: 404 });
    const updated = await prisma.hospitalTask.update({ where: { id: task.id }, data: { doneAt: new Date() } });
    return NextResponse.json({ task: updated });
  }
  if (parsed.data.kind === "plan") {
    const plan = await prisma.hospitalPlan.create({
      data: {
        hospitalizationId: stay.id,
        medication: parsed.data.medication,
        dose: parsed.data.dose,
        schedule: parsed.data.schedule,
      },
    });
    return NextResponse.json({ plan });
  }

  if (parsed.data.planId) {
    const plan = await prisma.hospitalPlan.findFirst({ where: { id: parsed.data.planId, hospitalizationId: stay.id } });
    if (!plan) return NextResponse.json({ error: "Trajtimi i planifikuar nuk u gjet." }, { status: 404 });
  }

  const administration = await prisma.medAdministration.create({
    data: {
      clinicId: auth.user.clinicId,
      hospitalizationId: stay.id,
      planId: parsed.data.planId,
      medication: parsed.data.medication,
      quantity: parsed.data.quantity,
      unit: parsed.data.unit,
      administeredAt: parsed.data.administeredAt ? new Date(parsed.data.administeredAt) : new Date(),
      administeredById: auth.user.id,
    },
  });
  return NextResponse.json({ administration });
}
