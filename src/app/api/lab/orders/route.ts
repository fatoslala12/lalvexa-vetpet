import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { userCan } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  patientId: z.string().min(1),
  testId: z.string().min(1),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("lab", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || (!userCan(auth.user, "lab", "CREATE") && !userCan(auth.user, "clinical_records", "CREATE"))) {
    return NextResponse.json({ error: "Nuk ke leje për kërkesë analize." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kërkesa për analizë është e paplotë." }, { status: 400 });
  const [patient, test] = await Promise.all([
    prisma.patient.findFirst({ where: { id: parsed.data.patientId, clinicId: auth.user.clinicId } }),
    prisma.labTest.findFirst({ where: { id: parsed.data.testId, clinicId: auth.user.clinicId, active: true } }),
  ]);
  if (!patient || !test) return NextResponse.json({ error: "Kafsha ose analiza nuk u gjet." }, { status: 404 });
  const order = await prisma.labOrder.create({
    data: {
      clinicId: auth.user.clinicId,
      patientId: patient.id,
      testId: test.id,
      requestedById: auth.user.id,
    },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "CREATE", resource: "lab", resourceId: order.id });
  return NextResponse.json({ order });
}
