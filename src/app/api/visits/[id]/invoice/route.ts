import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { userCan } from "@/lib/auth";
import { canApproveClinical } from "@/lib/clinical";
import { createVisitDraft, FinanceError } from "@/lib/finance";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  if (!canApproveClinical(auth.user) && !userCan(auth.user, "invoices", "CREATE")) {
    return NextResponse.json({ error: "Nuk ke leje për ta kaluar vizitën në faturim." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const invoice = await prisma.$transaction((tx) => createVisitDraft(tx, { clinicId: auth.user.clinicId!, visitId: id }));
    await writeAudit({
      clinicId: auth.user.clinicId,
      actorId: auth.user.id,
      action: "CREATE",
      resource: "invoices",
      resourceId: invoice.id,
      meta: { visitId: id, draft: true },
    });
    return NextResponse.json({ invoice });
  } catch (error) {
    if (error instanceof FinanceError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
