import { NextResponse } from "next/server";
import { getSessionUser, userCan, type SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import type { Action, Resource } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { MODULE_FOR_RESOURCE, parseModules } from "@/lib/plans";

export async function authorize(
  resource: Resource,
  action: Action,
  options?: { clinicRequired?: boolean },
): Promise<{ user: SessionUser } | { response: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return { response: NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 }) };
  }

  if (options?.clinicRequired !== false && !user.clinicId && user.role !== "SUPER_ADMIN") {
    return { response: NextResponse.json({ error: "Llogaria nuk i përket një klinike." }, { status: 403 }) };
  }

  const needed = MODULE_FOR_RESOURCE[resource];
  if (needed && user.clinicId && user.role !== "SUPER_ADMIN") {
    const clinic = await prisma.clinic.findUnique({ where: { id: user.clinicId }, select: { modules: true, active: true } });
    const modules = parseModules(clinic?.modules);
    if (!clinic?.active || !modules.includes(needed)) {
      return { response: NextResponse.json({ error: "Ky modul nuk është aktiv për klinikën." }, { status: 403 }) };
    }
  }

  if (!userCan(user, resource, action)) {
    await writeAudit({
      clinicId: user.clinicId,
      actorId: user.id,
      action: "DENY",
      resource,
      meta: { permission: action },
    });
    return { response: NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 }) };
  }

  return { user };
}

export function clinicFilter(user: SessionUser) {
  if (user.role === "SUPER_ADMIN") {
    return null;
  }
  return user.clinicId;
}
