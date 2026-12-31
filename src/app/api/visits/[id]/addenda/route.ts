import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canApproveClinical } from "@/lib/clinical";

const schema = z.object({ body: z.string().min(5).max(4000) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Vetëm veterineri mund të shtojë korrigjim të dokumentuar." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Shtesa është e paplotë." }, { status: 400 });
  const { id } = await context.params;
  const visit = await prisma.visit.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!visit) return NextResponse.json({ error: "Vizita nuk u gjet." }, { status: 404 });
  if (visit.status !== "FINALIZED") {
    return NextResponse.json({ error: "Shtesa përdoret vetëm pasi vizita të jetë finalizuar." }, { status: 409 });
  }
  const addendum = await prisma.visitAddendum.create({
    data: { clinicId: auth.user.clinicId, visitId: visit.id, authorId: auth.user.id, body: parsed.data.body },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "clinical_records",
    resourceId: visit.id,
    meta: { addendum: addendum.id },
  });
  return NextResponse.json({ addendum });
}
