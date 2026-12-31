import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { userCan } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { labFlag } from "@/lib/advanced";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("collect") }),
  z.object({
    action: z.literal("result"),
    results: z.array(z.object({ analyte: z.string().min(1).max(80), value: z.string().min(1).max(40), unit: z.string().min(1).max(20) })).min(1).max(30),
  }),
  z.object({ action: z.literal("approve") }),
]);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("lab", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Veprimi i laboratorit është i pavlefshëm." }, { status: 400 });
  const { id } = await context.params;
  const order = await prisma.labOrder.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { patient: true, test: { include: { ranges: true } } },
  });
  if (!order) return NextResponse.json({ error: "Kërkesa nuk u gjet." }, { status: 404 });

  if (parsed.data.action === "collect") {
    if (!userCan(auth.user, "lab", "UPDATE") && !userCan(auth.user, "lab", "CREATE")) {
      return NextResponse.json({ error: "Marrjen e mostrës e regjistron laboratori." }, { status: 403 });
    }
    if (order.status !== "REQUESTED") return NextResponse.json({ error: "Mostra është regjistruar tashmë." }, { status: 409 });
    const barcode = `LV-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const updated = await prisma.labOrder.update({
      where: { id: order.id },
      data: { status: "COLLECTED", barcode, collectedAt: new Date(), collectedById: auth.user.id },
    });
    return NextResponse.json({ order: updated });
  }

  if (parsed.data.action === "result") {
    if (!userCan(auth.user, "lab", "UPDATE")) return NextResponse.json({ error: "Rezultatet i hedh personeli i laboratorit." }, { status: 403 });
    if (order.status === "APPROVED") return NextResponse.json({ error: "Rezultati i miratuar nuk ndryshohet." }, { status: 409 });
    if (order.status !== "COLLECTED" && order.status !== "RESULTED") {
      return NextResponse.json({ error: "Rezultati kërkon mostrën e marrë." }, { status: 409 });
    }
    const range = order.test.ranges.find((item) => item.species === order.patient.species);
    await prisma.labResult.deleteMany({ where: { orderId: order.id } });
    await prisma.labResult.createMany({
      data: parsed.data.results.map((item) => ({
        orderId: order.id,
        analyte: item.analyte,
        value: item.value,
        unit: item.unit,
        refLow: range?.low,
        refHigh: range?.high,
        flag: labFlag(item.value, range?.low ? Number(range.low) : null, range?.high ? Number(range.high) : null),
      })),
    });
    const updated = await prisma.labOrder.update({
      where: { id: order.id },
      data: { status: "RESULTED", resultedAt: new Date() },
      include: { results: true },
    });
    return NextResponse.json({ order: updated });
  }

  if (!userCan(auth.user, "lab", "APPROVE")) {
    return NextResponse.json({ error: "Rezultatin e miraton personeli i autorizuar." }, { status: 403 });
  }
  if (order.status !== "RESULTED") return NextResponse.json({ error: "Miratimi kërkon rezultate të hedhura." }, { status: 409 });
  const updated = await prisma.labOrder.update({
    where: { id: order.id },
    data: { status: "APPROVED", approvedAt: new Date(), approvedById: auth.user.id },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "APPROVE", resource: "lab", resourceId: order.id });
  return NextResponse.json({ order: updated });
}
