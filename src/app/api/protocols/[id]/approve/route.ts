import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canApproveClinical } from "@/lib/clinical";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Skemën e miraton veterineri." }, { status: 403 });
  }
  const { id } = await context.params;
  const protocol = await prisma.vaccineProtocol.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!protocol) return NextResponse.json({ error: "Skema nuk u gjet." }, { status: 404 });
  const updated = await prisma.vaccineProtocol.update({
    where: { id: protocol.id },
    data: { approvedAt: new Date(), approvedById: auth.user.id },
  });
  return NextResponse.json({ protocol: updated });
}
