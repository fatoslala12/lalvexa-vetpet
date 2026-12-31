import { prisma } from "@/lib/prisma";
import { notifyOwner } from "@/lib/notify";
import type { OwnerUser } from "@/lib/portal";

export async function ensureOwnerReminders(user: OwnerUser) {
  const now = new Date();
  const soon = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const vaccineUntil = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const client = await prisma.client.findFirst({ where: { id: user.clientId, clinicId: user.clinicId } });
  if (!client) return;

  const appointments = await prisma.appointment.findMany({
    where: {
      clinicId: user.clinicId,
      patient: { clientId: user.clientId },
      status: { in: ["SCHEDULED", "CONFIRMED"] },
      startsAt: { gte: now, lte: soon },
    },
    include: { patient: true },
    take: 8,
  });

  for (const appointment of appointments) {
    const title = "Kujtesë takimi";
    const body = `${appointment.patient.name} · ${appointment.reason}`;
    const exists = await prisma.notification.findFirst({
      where: { clinicId: user.clinicId, userId: user.id, title, body, createdAt: { gte: new Date(now.getTime() - 20 * 60 * 60 * 1000) } },
    });
    if (exists) continue;
    await notifyOwner({
      clinicId: user.clinicId,
      userId: user.id,
      email: client.preferEmail ? client.email : null,
      phone: client.preferSms ? client.phone : null,
      title,
      body,
      href: "/portali/takimet",
    });
  }

  const vaccines = await prisma.vaccination.findMany({
    where: {
      clinicId: user.clinicId,
      patient: { clientId: user.clientId },
      nextDoseAt: { gte: now, lte: vaccineUntil },
    },
    include: { patient: true },
    take: 8,
  });
  for (const vaccine of vaccines) {
    const title = "Kujtesë vaksine";
    const body = `${vaccine.patient.name} · ${vaccine.vaccineType}`;
    const exists = await prisma.notification.findFirst({
      where: { clinicId: user.clinicId, userId: user.id, title, body, createdAt: { gte: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000) } },
    });
    if (exists) continue;
    await notifyOwner({
      clinicId: user.clinicId,
      userId: user.id,
      email: client.preferEmail ? client.email : null,
      phone: client.preferSms ? client.phone : null,
      title,
      body,
      href: "/portali/vaksinat",
    });
  }
}
