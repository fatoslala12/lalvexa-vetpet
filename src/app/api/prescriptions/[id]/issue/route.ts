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
    return NextResponse.json({ error: "Recetën e lëshon veterineri." }, { status: 403 });
  }
  const { id } = await context.params;
  const prescription = await prisma.prescription.findFirst({
    where: { id, clinicId: auth.user.clinicId },
    include: { items: true },
  });
  if (!prescription) return NextResponse.json({ error: "Receta nuk u gjet." }, { status: 404 });
  if (prescription.items.some((item) => !item.dose.trim())) {
    return NextResponse.json({ error: "Çdo medikament duhet të ketë dozë të vendosur nga veterineri." }, { status: 400 });
  }
  const updated = await prisma.prescription.update({
    where: { id: prescription.id },
    data: { status: "ISSUED", issuedAt: new Date() },
  });
  return NextResponse.json({ prescription: updated });
}
