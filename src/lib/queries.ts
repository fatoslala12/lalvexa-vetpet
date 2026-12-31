import { prisma } from "@/lib/prisma";
import { addDays, startOfTiraneDay } from "@/lib/format";

export async function getDashboardData(clinicId: string) {
  const start = startOfTiraneDay();
  const end = addDays(start, 1);
  const weekAgo = addDays(start, -13);

  const [
    appointmentsToday,
    patientsTotal,
    hospitalized,
    invoices,
    visits,
    upcomingVaccines,
    recentPatients,
    species,
  ] = await Promise.all([
    prisma.appointment.findMany({
      where: { clinicId, startsAt: { gte: start, lt: end } },
      include: { patient: { include: { client: true } }, vet: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.patient.count({ where: { clinicId, status: { not: "DECEASED" } } }),
    prisma.patient.count({ where: { clinicId, status: "HOSPITALIZED" } }),
    prisma.invoice.findMany({
      where: { clinicId, issuedAt: { gte: weekAgo } },
      include: { items: true },
    }),
    prisma.visit.findMany({
      where: { clinicId, visitedAt: { gte: weekAgo } },
      select: { visitedAt: true },
    }),
    prisma.appointment.count({
      where: {
        clinicId,
        status: "SCHEDULED",
        reason: { contains: "vaksin", mode: "insensitive" },
        startsAt: { gte: start, lt: addDays(start, 14) },
      },
    }),
    prisma.patient.findMany({
      where: { clinicId },
      include: { client: true },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    prisma.patient.groupBy({
      by: ["species"],
      where: { clinicId, status: { not: "DECEASED" } },
      _count: { _all: true },
    }),
  ]);

  const paidToday = invoices
    .filter((invoice) => invoice.status === "PAID" && invoice.paidAt && invoice.paidAt >= start && invoice.paidAt < end)
    .reduce((sum, invoice) => sum + invoiceTotal(invoice.items), 0);

  const outstanding = invoices
    .filter((invoice) => invoice.status === "ISSUED" || invoice.status === "OVERDUE")
    .reduce((sum, invoice) => sum + Math.max(0, invoiceTotal(invoice.items, invoice.discountAmount) - Number(invoice.paidAmount)), 0);

  const revenueSeries = Array.from({ length: 14 }, (_, index) => {
    const dayStart = addDays(start, index - 13);
    const dayEnd = addDays(dayStart, 1);
    const value = invoices
      .filter((invoice) => invoice.status === "PAID" && invoice.paidAt && invoice.paidAt >= dayStart && invoice.paidAt < dayEnd)
      .reduce((sum, invoice) => sum + invoiceTotal(invoice.items), 0);
    return {
      label: new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Tirane",
        day: "2-digit",
        month: "2-digit",
      })
        .format(dayStart)
        .replace("/", "."),
      value,
    };
  });

  const visitSeries = Array.from({ length: 14 }, (_, index) => {
    const dayStart = addDays(start, index - 13);
    const dayEnd = addDays(dayStart, 1);
    return {
      label: new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Tirane",
        day: "2-digit",
        month: "2-digit",
      })
        .format(dayStart)
        .replace("/", "."),
      value: visits.filter((visit) => visit.visitedAt >= dayStart && visit.visitedAt < dayEnd).length,
    };
  });

  return {
    appointmentsToday,
    patientsTotal,
    hospitalized,
    paidToday,
    outstanding,
    upcomingVaccines,
    recentPatients,
    revenueSeries,
    visitSeries,
    species: species.map((row) => ({ species: row.species, count: row._count._all })),
    completedToday: appointmentsToday.filter((item) => item.status === "COMPLETED").length,
    waitingToday: appointmentsToday.filter((item) => item.status === "CHECKED_IN" || item.status === "WAITING" || item.status === "CONFIRMED").length,
  };
}

export function invoiceTotal(
  items: { quantity: number; unitPrice: { toString(): string } | number; taxRate?: { toString(): string } | number | null }[],
  discountAmount: { toString(): string } | number | null = 0,
) {
  const gross = items.reduce((sum, item) => {
    const net = item.quantity * Number(item.unitPrice);
    return sum + net + net * (Number(item.taxRate ?? 0) / 100);
  }, 0);
  return Math.max(0, gross - Number(discountAmount ?? 0));
}
