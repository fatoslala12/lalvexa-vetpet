import { prisma } from "@/lib/prisma";
import { addDays, formatDateTime, formatTime, startOfTiraneDay } from "@/lib/format";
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
  href?: string;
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

export async function getSmartDashboard(
  clinicId: string,
  role: Role,
  options: { userId?: string; branchId?: string; days?: number } = {},
) {
  const days = options.days === 7 || options.days === 90 ? options.days : 30;
  const today = startOfTiraneDay();
  const tomorrow = addDays(today, 1);
  const periodStart = addDays(today, -(days - 1));
  const previousStart = addDays(periodStart, -days);
  const expiryUntil = addDays(today, 30);
  const vaccineUntil = addDays(today, 14);
  const branchFilter = options.branchId ? { branchId: options.branchId } : {};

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
    agenda,
    waiting,
    openVisits,
    drafts,
    labResults,
    tasks,
    lowStock,
    expiredLots,
    movementsToday,
    openOrders,
    expenses,
    cash,
    activity,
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
      where: { clinicId, status: { in: ["ISSUED", "OVERDUE", "DRAFT"] } },
      include: { items: true },
    }),
    prisma.vaccination.count({ where: { clinicId, nextDoseAt: { gte: today, lte: vaccineUntil } } }),
    prisma.stockLot.count({ where: { clinicId, quantity: { gt: 0 }, expiresAt: { gte: today, lte: expiryUntil }, ...branchFilter } }),
    prisma.cage.findMany({ where: { clinicId, active: true } }),
    prisma.hospitalization.count({ where: { clinicId, status: { not: "DISCHARGED" } } }),
    prisma.appointment.count({ where: { clinicId, status: "CANCELLED", startsAt: { gte: periodStart, lt: tomorrow }, ...branchFilter } }),
    prisma.appointment.count({ where: { clinicId, status: "CANCELLED", startsAt: { gte: previousStart, lt: periodStart }, ...branchFilter } }),
    prisma.visit.findMany({
      where: { clinicId, visitedAt: { gte: startOfMonth(today, 11), lt: tomorrow } },
      select: { visitedAt: true, vetId: true },
    }),
    prisma.appointment.findMany({
      where: { clinicId, startsAt: { gte: periodStart, lt: tomorrow }, ...branchFilter },
      select: { vetId: true, branchId: true, serviceId: true, status: true, vet: { select: { fullName: true } }, branch: { select: { name: true } }, service: { select: { name: true } } },
    }),
    prisma.patient.groupBy({
      by: ["species"],
      where: { clinicId, status: { not: "DECEASED" } },
      _count: { _all: true },
    }),
    prisma.branch.findMany({ where: { clinicId, active: true }, select: { id: true, name: true } }),
    prisma.appointment.findMany({
      where: {
        clinicId,
        startsAt: { gte: today, lt: tomorrow },
        status: { not: "CANCELLED" },
        ...branchFilter,
        ...(role === "VET" || role === "VET_ASSISTANT" ? (options.userId ? { vetId: options.userId } : {}) : {}),
      },
      include: { patient: true },
      orderBy: { startsAt: "asc" },
      take: 8,
    }),
    prisma.appointment.count({
      where: { clinicId, startsAt: { gte: today, lt: tomorrow }, status: { in: ["CHECKED_IN", "WAITING", "CONFIRMED"] }, ...branchFilter },
    }),
    prisma.visit.count({ where: { clinicId, status: "DRAFT" } }),
    prisma.visit.findMany({
      where: { clinicId, status: "DRAFT", ...(options.userId && (role === "VET" || role === "VET_ASSISTANT") ? { vetId: options.userId } : {}) },
      include: { patient: true },
      orderBy: { visitedAt: "desc" },
      take: 6,
    }),
    prisma.labOrder.count({ where: { clinicId, status: "RESULTED" } }),
    prisma.staffTask.count({
      where: {
        clinicId,
        status: { notIn: ["DONE", "CANCELLED"] },
        ...(options.userId ? { OR: [{ assigneeId: options.userId }, { team: true }] } : {}),
      },
    }),
    prisma.inventoryItem.count({ where: { clinicId, active: true } }),
    prisma.stockLot.count({ where: { clinicId, quantity: { gt: 0 }, expiresAt: { lt: today }, ...branchFilter } }),
    prisma.stockMovement.count({ where: { clinicId, createdAt: { gte: today, lt: tomorrow }, ...branchFilter } }),
    prisma.purchaseOrder.count({ where: { clinicId, status: "ORDERED" } }),
    prisma.expense.findMany({ where: { clinicId, spentAt: { gte: periodStart, lt: tomorrow } } }),
    prisma.cashSession.findFirst({ where: { clinicId, status: "OPEN", ...branchFilter }, include: { branch: true } }),
    prisma.auditLog.findMany({
      where: {
        clinicId,
        createdAt: { gte: periodStart, lt: tomorrow },
        action: { notIn: ["LOGIN", "LOGOUT", "LOGIN_FAILED", "LOGIN_2FA_FAILED", "DENY"] },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, action: true, resource: true, createdAt: true },
    }),
  ]);

  const revenue = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const previousRevenue = previousPayments.reduce((sum, row) => sum + Number(row.amount), 0);
  const unpaidInvoices = openInvoices.filter((invoice) => invoice.status === "ISSUED" || invoice.status === "OVERDUE");
  const unpaid = unpaidInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice).remaining, 0);
  const capacity = cages.reduce((sum, cage) => sum + cage.capacity, 0);
  const expenseTotal = expenses.reduce((sum, row) => sum + Number(row.amount), 0);
  const lowItems = await prisma.inventoryItem.findMany({
    where: { clinicId, active: true },
    select: { quantity: true, minStock: true },
  });
  const lowCount = lowItems.filter((item) => Number(item.quantity) <= Number(item.minStock)).length;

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

  const upcoming = await prisma.appointment.count({
    where: { clinicId, startsAt: { gte: tomorrow }, status: { in: ["SCHEDULED", "CONFIRMED"] }, ...branchFilter },
  });

  const allKpis: Kpi[] = [
    { key: "visits", label: "Vizitat e sotme", value: visitsToday, previous: visitsPreviousToday, hint: "Vizita të finalizuara sot", href: "/vizitat" },
    { key: "animals", label: "Pacientët aktivë", value: activeAnimals, hint: "Pa kafshët e ndjera", href: "/pacientet" },
    { key: "owners", label: "Pronarët e rinj", value: newOwners, previous: previousOwners, hint: `${days} ditët e fundit`, href: "/klientet" },
    { key: "revenue", label: "Të ardhurat", value: Math.round(revenue), previous: Math.round(previousRevenue), hint: `Pagesa të ${days} ditëve`, money: true, href: "/faturat?tab=pagesat" },
    { key: "payments", label: "Pagesat", value: payments.length, hint: `Mandatë të ${days} ditëve`, href: "/faturat?tab=pagesat" },
    { key: "unpaid", label: "Detyrimet e papaguara", value: Math.round(unpaid), hint: "Fatura të hapura", money: true, href: "/faturat?tab=detyrimet" },
    { key: "openInvoices", label: "Faturat e hapura", value: unpaidInvoices.length, hint: "Të lëshuara ose të vonuara", href: "/faturat?tab=faturat" },
    { key: "expenses", label: "Shpenzimet", value: Math.round(expenseTotal), hint: `${days} ditët e fundit`, money: true, href: "/faturat?tab=shpenzimet" },
    { key: "cash", label: "Gjendja e arkës", value: cash ? Math.round(Number(cash.openingFloat)) : 0, hint: cash ? `E hapur te ${cash.branch.name}` : "Asnjë arkë e hapur", money: true, href: "/faturat?tab=arka" },
    { key: "vaccines", label: "Vaksinat në afat", value: vaccinesDue, hint: "Rapel në 14 ditë", href: "/vaksinat?tab=afat" },
    { key: "expiry", label: "Produktet pranë skadencës", value: expiringLots, hint: "Lote me stok në 30 ditë", href: "/farmacia?tab=lotet" },
    { key: "expired", label: "Produktet e skaduara", value: expiredLots, hint: "Lote me stok dhe datë të kaluar", href: "/farmacia?tab=lotet" },
    { key: "products", label: "Produktet totale", value: lowStock, hint: "Produkte aktive në magazinë", href: "/farmacia?tab=produktet" },
    { key: "lowStock", label: "Stoku i ulët", value: lowCount, hint: "Nën minimumin e regjistruar", href: "/farmacia?tab=permbledhje" },
    { key: "movements", label: "Lëvizjet e sotme", value: movementsToday, hint: "Hyrje, dalje dhe transferime", href: "/farmacia?tab=levizjet" },
    { key: "orders", label: "Porositë e furnizimit", value: openOrders, hint: "Porosi ende të pamarra", href: "/farmacia?tab=porosite" },
    { key: "upcoming", label: "Takimet e ardhshme", value: upcoming, hint: "Të planifikuara pas sot", href: "/takimet" },
    { key: "waiting", label: "Pacientët në pritje", value: waiting, hint: "Në sallën e pritjes sot", href: "/pritja" },
    { key: "drafts", label: "Skicat", value: openVisits, hint: "Vizita të pafinalizuara", href: "/vizitat" },
    { key: "labs", label: "Analizat e ardhura", value: labResults, hint: "Rezultate që presin shqyrtim", href: "/laboratori" },
    { key: "tasks", label: "Detyrat klinike", value: tasks, hint: "Detyra të hapura", href: "/detyrat" },
    { key: "capacity", label: "Kapaciteti i hospitalizimit", value: capacity, hint: `${stays} të shtruar, ${Math.max(0, capacity - stays)} vende të lira`, href: "/hospitalizimi" },
    { key: "cancelled", label: "Takimet e anuluara", value: cancelled, previous: previousCancelled, hint: `${days} ditët e fundit`, href: "/takimet" },
  ];

  const visible = roleKpis(role);
  return {
    role,
    days,
    kpis: allKpis.filter((kpi) => visible.includes(kpi.key)),
    agenda: agenda.map((item) => ({
      id: item.id,
      time: formatTime(item.startsAt),
      title: item.patient.name,
      detail: item.reason,
      href: "/takimet",
    })),
    drafts: drafts.map((visit) => ({
      id: visit.id,
      title: visit.patient.name,
      detail: visit.complaint,
      href: `/vizitat/${visit.id}`,
    })),
    activity: activity.map((item) => ({
      id: item.id,
      title: item.action,
      detail: item.resource,
      at: formatDateTime(item.createdAt),
    })),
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
  if (role === "PHARMACIST") return [];
  if (role === "LAB_TECH") return ["visitsByMonth", "species", "services"];
  if (role === "RECEPTION") return ["visitsByMonth", "species", "services", "branches", "comparison"];
  if (role === "VET" || role === "VET_ASSISTANT") return ["visitsByMonth", "species", "vetLoad", "services", "comparison"];
  return ["visitsByMonth", "revenueByService", "species", "vetLoad", "services", "branches", "comparison"];
}

function roleKpis(role: Role) {
  if (role === "FINANCE") return ["revenue", "payments", "unpaid", "openInvoices", "expenses", "cash"];
  if (role === "PHARMACIST") return ["products", "lowStock", "expiry", "expired", "movements", "orders"];
  if (role === "LAB_TECH") return ["visits", "animals", "labs", "vaccines"];
  if (role === "RECEPTION") return ["visits", "waiting", "upcoming", "animals", "vaccines"];
  if (role === "VET" || role === "VET_ASSISTANT") return ["waiting", "drafts", "labs", "vaccines", "tasks", "visits"];
  return ["visits", "revenue", "animals", "upcoming", "vaccines", "unpaid", "expiry"];
}
