import { prisma } from "@/lib/prisma";
import { TIME_ZONE } from "@/lib/format";

const ACTIVE_BLOCKING = ["SCHEDULED", "CONFIRMED", "CHECKED_IN", "WAITING", "IN_PROGRESS"] as const;

export function tiraneParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekdayMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return {
    ymd: `${get("year")}-${get("month")}-${get("day")}`,
    weekday: weekdayMap[get("weekday")] ?? 1,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function overlaps(startA: Date, endA: Date, startB: Date, endB: Date) {
  return startA < endB && startB < endA;
}

export async function assertBookable(input: {
  clinicId: string;
  vetId: string;
  roomId?: string | null;
  startsAt: Date;
  endsAt: Date;
  ignoreId?: string;
}) {
  if (input.endsAt <= input.startsAt) {
    return "Ora e mbarimit duhet të jetë pas fillimit.";
  }

  const start = tiraneParts(input.startsAt);
  const end = tiraneParts(input.endsAt);
  const hours = await prisma.vetHours.findMany({
    where: { clinicId: input.clinicId, userId: input.vetId },
  });
  if (hours.length > 0) {
    const window = hours.find((item) => item.weekday === start.weekday);
    if (!window || start.minutes < window.startMin || end.minutes > window.endMin || start.ymd !== end.ymd) {
      return "Veterineri nuk është në orar në këtë interval.";
    }
  } else if (start.weekday === 7 || start.minutes < 8 * 60 || end.minutes > 20 * 60) {
    return "Takimi bie jashtë orarit të klinikës.";
  }

  const absence = await prisma.vetAbsence.findFirst({
    where: {
      clinicId: input.clinicId,
      userId: input.vetId,
      startsAt: { lt: input.endsAt },
      endsAt: { gt: input.startsAt },
    },
  });
  if (absence) return "Veterineri është në pushim ose mungesë.";

  const conflicts = await prisma.appointment.findMany({
    where: {
      clinicId: input.clinicId,
      status: { in: [...ACTIVE_BLOCKING] },
      startsAt: { lt: input.endsAt },
      endsAt: { gt: input.startsAt },
      ...(input.ignoreId ? { id: { not: input.ignoreId } } : {}),
      OR: [
        { vetId: input.vetId },
        ...(input.roomId ? [{ roomId: input.roomId }] : []),
      ],
    },
    include: { patient: true, vet: true },
    take: 3,
  });
  if (conflicts.length > 0) {
    const hit = conflicts[0];
    return `Mbivendosje me ${hit.patient.name} te ${hit.vet.fullName}.`;
  }
  return null;
}

export async function sweepReminders(clinicId: string) {
  const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
  if (!clinic?.notifyAppointments) return 0;
  const now = new Date();
  const until = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const due = await prisma.appointment.findMany({
    where: {
      clinicId,
      reminderSentAt: null,
      status: { in: ["SCHEDULED", "CONFIRMED"] },
      startsAt: { gte: now, lte: until },
    },
    include: { patient: { include: { client: true } } },
    take: 40,
  });
  const { notifyOwner } = await import("@/lib/notify");
  for (const appointment of due) {
    await prisma.notification.create({
      data: {
        clinicId,
        userId: appointment.vetId,
        title: "Kujtesë takimi",
        body: `${appointment.patient.name} · ${appointment.reason}`,
        href: "/takimet",
      },
    });
    const owner = await prisma.user.findFirst({
      where: { clinicId, clientId: appointment.patient.clientId, role: "PET_OWNER", active: true },
    });
    await notifyOwner({
      clinicId,
      userId: owner?.id,
      email: appointment.patient.client.preferEmail ? appointment.patient.client.email : null,
      phone: appointment.patient.client.preferSms ? appointment.patient.client.phone : null,
      title: "Kujtesë takimi",
      body: `${appointment.patient.name} · ${appointment.reason}`,
      href: "/portali/takimet",
    });
    await prisma.appointment.update({
      where: { id: appointment.id },
      data: { reminderSentAt: new Date() },
    });
  }
  return due.length;
}

export async function ensureWaitingRoomToken(clinicId: string) {
  const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
  if (!clinic) return null;
  if (clinic.waitingRoomToken) return clinic.waitingRoomToken;
  const token = `sala_${clinic.slug}_${clinic.id.slice(-8)}`;
  await prisma.clinic.update({ where: { id: clinicId }, data: { waitingRoomToken: token } });
  return token;
}

export function isYmd(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}
