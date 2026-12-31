import { prisma } from "@/lib/prisma";
import { addDays, startOfTiraneDay } from "@/lib/format";
import { invoiceBalance } from "@/lib/finance";
import { invoiceTotal } from "@/lib/queries";
import { speciesLabel } from "@/lib/labels";
import type { Role } from "@/generated/prisma/client";

export type Kpi = {
  key: string;
  label: string;
  value: number;
  hint: string;
  money?: boolean;
  previous?: number;
};

function monthLabel(date: Date) {
  return new Intl.DateTimeFormat("sq-AL", { timeZone: "Europe/Tirane", month: "short" }).format(date);
}

function startOfMonth(reference: Date, monthsBack: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Tirane",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(reference);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const shifted = new Date(Date.UTC(year, month - 1 - monthsBack, 1));
  return new Date(`${shifted.toISOString().slice(0, 7)}-01T00:00:00+01:00`);
}

export async function getSmartDashboard(clinicId: string, role: Role) {
  const today = startOfTiraneDay();
  const tomorrow = addDays(today, 1);
  const periodStart = addDays(today, -29);
  const previousStart = addDays(periodStart, -30);
  const expiryUntil = addDays(today, 30);
  const vaccineUntil = addDays(today, 14);

  const [
    visitsToday,
    visitsPreviousToday,
    visitsPeriod,
    visitsPreviousPeriod,
    activeAnimals,
    newOwners,
    previousOwners,
    payments,
    previousPayments,
    openInvoices,
    vaccinesDue,
    expiringLots,
    cages,
    stays,
    cancelled,
    previousCancelled,
    visits,
    appointments,
    patients,
    branches,
  ] = await Promise.all([
    prisma.visit.count({ where: { clinicId, visitedAt: { gte: today, lt: tomorrow }, status: "FINALIZED" } }),
    prisma.visit.count({ where: { clinicId, visitedAt: { gte: addDays(today, -1), lt: today }, status: "FINALIZED" } }),
    prisma.visit.count({ where: { clinicId, visitedAt: { gte: periodStart, lt: tomorrow } } }),
    prisma.visit.count({ where: { clinicId, visitedAt: { gte: previousStart, lt: periodStart } } }),
    prisma.patient.count({ where: { clinicId, status: { not: "DECEASED" } } }),
    prisma.client.count({ where: { clinicId, createdAt: { gte: periodStart, lt: tomorrow } } }),
    prisma.client.count({ where: { clinicId, createdAt: { gte: previousStart, lt: periodStart } } }),
    prisma.payment.findMany({ where: { clinicId, paidAt: { gte: periodStart, lt: tomorrow } } }),
    prisma.payment.findMany({ where: { clinicId, paidAt: { gte: previousStart, lt: periodStart } } }),
    prisma.invoice.findMany({
      where: { clinicId, status: { in: ["ISSUED", "OVERDUE"] } },
      include: { items: true },
    }),
    prisma.vaccination.count({ where: { clinicId, nextDoseAt: { gte: today, lte: vaccineUntil } } }),
    prisma.stockLot.count({ where: { clinicId, quantity: { gt: 0 }, expiresAt: { gte: today, lte: expiryUntil } } }),
    prisma.cage.findMany({ where: { clinicId, active: true } }),
    prisma.hospitalization.count({ where: { clinicId, status: { not: "DISCHARGED" } } }),
    prisma.appointment.count({ where: { clinicId, status: "CANCELLED", startsAt: { gte: periodStart, lt: tomorrow } } }),
    prisma.appointment.count({ where: { clinicId, status: "CANCELLED", startsAt: { gte: previousStart, lt: periodStart } } }),
    prisma.visit.findMany({
      where: { clinicId, visitedAt: { gte: startOfMonth(today, 11), lt: tomorrow } },
      select: { visitedAt: true, vetId: true },
    }),
    prisma.appointment.findMany({
      where: { clinicId, startsAt: { gte: periodStart, lt: tomorrow } },
      select: { vetId: true, branchId: true, serviceId: true, status: true, vet: { select: { fullName: true } }, branch: { select: { name: true } }, service: { select: { name: true } } },
    }),
    prisma.patient.groupBy({
      by: ["species"],
      where: { clinicId, status: { not: "DECEASED" } },
      _count: { _all: true },
    }),
    prisma.branch.findMany({ where: { clinicId, active: true }, select: { id: true, name: true } }),
  ]);

  const revenue = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const previousRevenue = previousPayments.reduce((sum, row) => sum + Number(row.amount), 0);
  const unpaid = openInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice).remaining, 0);
  const capacity = cages.reduce((sum, cage) => sum + cage.capacity, 0);

  const paidInvoices = await prisma.invoice.findMany({
    where: { clinicId, status: "PAID", paidAt: { gte: periodStart, lt: tomorrow } },
    include: { items: true },
  });
  const revenueByService = new Map<string, number>();
  for (const invoice of paidInvoices) {
    for (const item of invoice.items) {
      revenueByService.set(item.description, (revenueByService.get(item.description) ?? 0) + invoiceTotal([item]));
    }
  }

  const visitsByMonth = Array.from({ length: 12 }, (_, index) => {
    const start = startOfMonth(today, 11 - index);
    const end = startOfMonth(today, 10 - index);
    return {
      label: monthLabel(start),
      value: visits.filter((visit) => visit.visitedAt >= start && visit.visitedAt < end).length,
    };
  });

  const vetLoad = new Map<string, number>();
  for (const appointment of appointments) {
    vetLoad.set(appointment.vet.fullName, (vetLoad.get(appointment.vet.fullName) ?? 0) + 1);
  }
  const requested = new Map<string, number>();
  for (const appointment of appointments) {
    const name = appointment.service?.name ?? "Pa shërbim";
    requested.set(name, (requested.get(name) ?? 0) + 1);
  }
  const branchPerf = branches.map((branch) => ({
    label: branch.name,
    value: appointments.filter((appointment) => appointment.branchId === branch.id).length,
  }));

  const allKpis: Kpi[] = [
    { key: "visits", label: "Vizitat e sotme", value: visitsToday, previous: visitsPreviousToday, hint: "Vizita të finalizuara sot" },
    { key: "animals", label: "Kafshët aktive", value: activeAnimals, hint: "Pa kafshët e ndjera" },
    { key: "owners", label: "Pronarët e rinj", value: newOwners, previous: previousOwners, hint: "30 ditët e fundit" },
    { key: "revenue", label: "Të ardhurat", value: Math.round(revenue), previous: Math.round(previousRevenue), hint: "Pagesa të 30 ditëve", money: true },
    { key: "unpaid", label: "Detyrimet e papaguara", value: Math.round(unpaid), hint: "Fatura të hapura", money: true },
    { key: "vaccines", label: "Vaksinat në afat", value: vaccinesDue, hint: "Rapel në 14 ditë" },
    { key: "expiry", label: "Produktet pranë skadencës", value: expiringLots, hint: "Lote me stok në 30 ditë" },
    { key: "capacity", label: "Kapaciteti i hospitalizimit", value: capacity, hint: `${stays} të shtruar, ${Math.max(0, capacity - stays)} vende të lira` },
    { key: "cancelled", label: "Takimet e anuluara", value: cancelled, previous: previousCancelled, hint: "30 ditët e fundit" },
  ];

  const visible = roleKpis(role);
  return {
    role,
    kpis: allKpis.filter((kpi) => visible.includes(kpi.key)),
    charts: {
      visitsByMonth,
      revenueByService: [...revenueByService.entries()].map(([label, value]) => ({ label, value: Math.round(value) })).sort((a, b) => b.value - a.value).slice(0, 8),
      species: patients.map((row) => ({ label: speciesLabel[row.species], value: row._count._all })),
      vetLoad: [...vetLoad.entries()].map(([label, value]) => ({ label, value })),
      services: [...requested.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 8),
      branches: branchPerf,
      comparison: [
        { label: "Vizita", current: visitsPeriod, previous: visitsPreviousPeriod },
        { label: "Pronarë të rinj", current: newOwners, previous: previousOwners },
        { label: "Anulime", current: cancelled, previous: previousCancelled },
      ],
    },
    visibleCharts: roleCharts(role),
    generatedAt: new Date().toISOString(),
  };
}

function roleCharts(role: Role) {
  if (role === "FINANCE") return ["revenueByService", "branches", "comparison"];
  if (role === "PHARMACIST") return ["visitsByMonth", "species"];
  if (role === "LAB_TECH") return ["visitsByMonth", "species", "services"];
  if (role === "RECEPTION") return ["visitsByMonth", "species", "services", "branches", "comparison"];
  if (role === "VET" || role === "VET_ASSISTANT") return ["visitsByMonth", "species", "vetLoad", "services", "comparison"];
  return ["visitsByMonth", "revenueByService", "species", "vetLoad", "services", "branches", "comparison"];
}

function roleKpis(role: Role) {
  if (role === "FINANCE") return ["revenue", "unpaid", "owners", "cancelled"];
  if (role === "PHARMACIST") return ["expiry", "animals", "visits"];
  if (role === "LAB_TECH") return ["visits", "animals", "vaccines"];
  if (role === "RECEPTION") return ["visits", "animals", "owners", "cancelled", "vaccines"];
  if (role === "VET" || role === "VET_ASSISTANT") return ["visits", "animals", "vaccines", "capacity", "cancelled"];
  return ["visits", "animals", "owners", "revenue", "unpaid", "vaccines", "expiry", "capacity", "cancelled"];
}
