import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canApproveClinical } from "@/lib/clinical";

const schema = z.object({ status: z.enum(["APPROVED", "CANCELLED"]) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Planin e vaksinimit e miraton veterineri." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Vendimi për planin është i pavlefshëm." }, { status: 400 });
  const { id } = await context.params;
  const item = await prisma.vaccinePlanItem.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!item) return NextResponse.json({ error: "Zëri i planit nuk u gjet." }, { status: 404 });
  const updated = await prisma.vaccinePlanItem.update({
    where: { id: item.id },
    data: {
      status: parsed.data.status,
      approvedAt: parsed.data.status === "APPROVED" ? new Date() : item.approvedAt,
    },
  });
  return NextResponse.json({ item: updated });
}
