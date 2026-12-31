import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { canApproveClinical, canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({
  status: z.enum(["PLANNED", "PREOP", "IN_PROGRESS", "RECOVERY", "COMPLETED", "CANCELLED"]).optional(),
  teamNote: z.string().max(500).optional(),
  preopAssessment: z.string().max(4000).optional(),
  checklistIdentity: z.boolean().optional(),
  checklistProcedure: z.boolean().optional(),
  checklistConsent: z.boolean().optional(),
  checklistAnesthesia: z.boolean().optional(),
  checklistEquipment: z.boolean().optional(),
  ownerConsentName: z.string().max(80).optional(),
  anesthesiaNotes: z.string().max(4000).optional(),
  operativeReport: z.string().max(4000).optional(),
  postopMonitoring: z.string().max(4000).optional(),
  dischargeAdvice: z.string().max(4000).optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për dokumentimin e kirurgjisë." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ndryshimi i kirurgjisë është i pavlefshëm." }, { status: 400 });
  const { id } = await context.params;
  const surgery = await prisma.surgery.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!surgery) return NextResponse.json({ error: "Ndërhyrja nuk u gjet." }, { status: 404 });

  const nextStatus = parsed.data.status ?? surgery.status;
  const consentName = parsed.data.ownerConsentName ?? surgery.ownerConsentName;
  if (nextStatus === "IN_PROGRESS") {
    if (!canApproveClinical(auth.user)) return NextResponse.json({ error: "Ndërhyrjen e nis kirurgu." }, { status: 403 });
    const checklist = {
      identity: parsed.data.checklistIdentity ?? surgery.checklistIdentity,
      procedure: parsed.data.checklistProcedure ?? surgery.checklistProcedure,
      consent: parsed.data.checklistConsent ?? surgery.checklistConsent,
      anesthesia: parsed.data.checklistAnesthesia ?? surgery.checklistAnesthesia,
      equipment: parsed.data.checklistEquipment ?? surgery.checklistEquipment,
    };
    if (!consentName || !Object.values(checklist).every(Boolean)) {
      return NextResponse.json({ error: "Para ndërhyrjes duhen checklist-i i sigurisë dhe pëlqimi i pronarit." }, { status: 409 });
    }
  }

  const updated = await prisma.surgery.update({
    where: { id: surgery.id },
    data: {
      ...parsed.data,
      ownerConsentAt: parsed.data.ownerConsentName ? new Date() : surgery.ownerConsentAt,
    },
  });
  await writeAudit({ clinicId: auth.user.clinicId, actorId: auth.user.id, action: "UPDATE", resource: "clinical_records", resourceId: surgery.id, meta: { surgery: true } });
  return NextResponse.json({ surgery: updated });
}
