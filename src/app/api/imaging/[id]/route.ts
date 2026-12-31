import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({ report: z.string().min(3).max(4000) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për raportin e imazherisë." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Raporti është i paplotë." }, { status: 400 });
  const { id } = await context.params;
  const study = await prisma.imagingStudy.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!study) return NextResponse.json({ error: "Ekzaminimi nuk u gjet." }, { status: 404 });
  const updated = await prisma.imagingStudy.update({ where: { id: study.id }, data: { report: parsed.data.report } });
  return NextResponse.json({ study: updated });
}
