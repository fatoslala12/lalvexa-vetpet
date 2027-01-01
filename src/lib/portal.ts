import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type OwnerUser = SessionUser & { clinicId: string; clientId: string };

export async function requireOwnerApi(): Promise<{ user: OwnerUser } | { response: NextResponse }> {
  const user = await getSessionUser();
  if (!user) return { response: NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 }) };
  if (user.role !== "PET_OWNER" || !user.clinicId || !user.clientId) {
    return { response: NextResponse.json({ error: "Kjo faqe është vetëm për pronarët." }, { status: 403 }) };
  }
  if (!user.modules.includes("portal")) {
    return { response: NextResponse.json({ error: "Portali nuk është aktiv për këtë klinikë." }, { status: 403 }) };
  }
  return { user: user as OwnerUser };
}

export async function ownedPatient(user: OwnerUser, patientId: string) {
  return prisma.patient.findFirst({
    where: { id: patientId, clinicId: user.clinicId, clientId: user.clientId },
  });
}

export function ownerPatientWhere(user: OwnerUser) {
  return { clinicId: user.clinicId, clientId: user.clientId };
}
