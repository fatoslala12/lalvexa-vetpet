import { prisma } from "@/lib/prisma";
import { invoiceBalance } from "@/lib/finance";
import { formatDateTime } from "@/lib/format";
import { appointmentStatusLabel, invoiceStatusLabel, speciesLabel } from "@/lib/labels";

export type ReportFilters = {
  from: Date;
  to: Date;
  branchId?: string;
  species?: string;
  vetId?: string;
};

export async function buildClinicReport(clinicId: string, filters: ReportFilters) {
  const span = filters.to.getTime() - filters.from.getTime();
  const previousFrom = new Date(filters.from.getTime() - span);
  const previousTo = filters.from;

  const patientWhere = {
    clinicId,
    ...(filters.species ? { species: filters.species as never } : {}),
  };

  const [visits, previousVisits, payments, previousPayments, appointments, invoices, vaccines] = await Promise.all([
    prisma.visit.findMany({
      where: {
        clinicId,
        visitedAt: { gte: filters.from, lt: filters.to },
        ...(filters.vetId ? { vetId: filters.vetId } : {}),
        patient: patientWhere,
      },
      include: { patient: true, vet: true },
      orderBy: { visitedAt: "asc" },
    }),
    prisma.visit.count({
      where: {
        clinicId,
        visitedAt: { gte: previousFrom, lt: previousTo },
        ...(filters.vetId ? { vetId: filters.vetId } : {}),
        patient: patientWhere,
      },
    }),
    prisma.payment.findMany({ where: { clinicId, paidAt: { gte: filters.from, lt: filters.to } } }),
    prisma.payment.findMany({ where: { clinicId, paidAt: { gte: previousFrom, lt: previousTo } } }),
    prisma.appointment.findMany({
      where: {
        clinicId,
        startsAt: { gte: filters.from, lt: filters.to },
        ...(filters.branchId ? { branchId: filters.branchId } : {}),
        ...(filters.vetId ? { vetId: filters.vetId } : {}),
        patient: patientWhere,
      },
      include: { patient: true, vet: true, branch: true, service: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.invoice.findMany({
      where: { clinicId, status: { in: ["ISSUED", "OVERDUE", "PAID"] }, issuedAt: { gte: filters.from, lt: filters.to } },
      include: { items: true, client: true },
    }),
    prisma.vaccination.count({
      where: { clinicId, administeredAt: { gte: filters.from, lt: filters.to }, patient: patientWhere },
    }),
  ]);

  const revenue = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const previousRevenue = previousPayments.reduce((sum, row) => sum + Number(row.amount), 0);
  const unpaid = invoices
    .filter((invoice) => invoice.status === "ISSUED" || invoice.status === "OVERDUE")
    .reduce((sum, invoice) => sum + invoiceBalance(invoice).remaining, 0);

  const rows = [
    ...visits.map((visit) => ({
      kind: "Vizitë",
      date: formatDateTime(visit.visitedAt),
      subject: visit.patient.name,
      detail: `${speciesLabel[visit.patient.species]} · ${visit.vet.fullName} · ${visit.diagnosis || visit.complaint}`,
      amount: "",
    })),
    ...appointments.map((appointment) => ({
      kind: "Takim",
      date: formatDateTime(appointment.startsAt),
      subject: appointment.patient.name,
      detail: `${appointment.vet.fullName} · ${appointment.branch?.name ?? "Pa degë"} · ${appointment.service?.name ?? appointment.reason} · ${appointmentStatusLabel[appointment.status]}`,
      amount: "",
    })),
    ...invoices.map((invoice) => ({
      kind: "Faturë",
      date: formatDateTime(invoice.issuedAt),
      subject: invoice.client.fullName,
      detail: `${invoice.number} · ${invoiceStatusLabel[invoice.status]}`,
      amount: String(Math.round(invoiceBalance(invoice).total)),
    })),
  ];

  return {
    summary: {
      visits: visits.length,
      previousVisits,
      revenue: Math.round(revenue),
      previousRevenue: Math.round(previousRevenue),
      appointments: appointments.length,
      cancelled: appointments.filter((item) => item.status === "CANCELLED").length,
      vaccines,
      unpaid: Math.round(unpaid),
    },
    rows,
  };
}

export function reportCsv(rows: { kind: string; date: string; subject: string; detail: string; amount: string }[]) {
  const header = "Lloji,Data,Subjekti,Detaji,Shuma";
  const lines = rows.map((row) => [row.kind, row.date, row.subject, row.detail, row.amount].map(csvCell).join(","));
  return [header, ...lines].join("\n");
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}
