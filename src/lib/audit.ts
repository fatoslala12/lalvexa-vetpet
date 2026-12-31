import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export async function writeAudit(input: {
  clinicId?: string | null;
  actorId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  meta?: Prisma.InputJsonValue;
  ip?: string | null;
}) {
  await prisma.auditLog.create({
    data: {
      clinicId: input.clinicId ?? null,
      actorId: input.actorId ?? null,
      action: input.action,
      resource: input.resource,
      resourceId: input.resourceId ?? null,
      meta: input.meta ?? undefined,
      ip: input.ip ?? null,
    },
  });
}
