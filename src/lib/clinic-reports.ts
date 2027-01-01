import { prisma } from "@/lib/prisma";
import { invoiceBalance, methodLabel } from "@/lib/finance";
import { formatDateTime } from "@/lib/format";
import { appointmentStatusLabel, invoiceStatusLabel, speciesLabel } from "@/lib/labels";
import { visitStatusLabel } from "@/lib/clinical";

export type ReportRow = {
  id: string;
  kind: string;
  date: string;
  occurredAt: string;
  subject: string;
  detail: string;
  amount: string;
  owner: string;
  vet: string;
  branch: string;
  status: string;
  href: string;
};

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

  const [visits, previousVisits, payments, previousPayments, appointments, invoices, vaccines, vaccinations] = await Promise.all([
    prisma.visit.findMany({
      where: {
        clinicId,
        visitedAt: { gte: filters.from, lt: filters.to },
        ...(filters.vetId ? { vetId: filters.vetId } : {}),
        patient: patientWhere,
      },
      include: { patient: { include: { client: true } }, vet: true, appointment: { include: { branch: true } } },
      orderBy: { visitedAt: "desc" },
    }),
    prisma.visit.count({
      where: {
        clinicId,
        visitedAt: { gte: previousFrom, lt: previousTo },
        ...(filters.vetId ? { vetId: filters.vetId } : {}),
        patient: patientWhere,
      },
    }),
    prisma.payment.findMany({
      where: { clinicId, paidAt: { gte: filters.from, lt: filters.to } },
      include: { invoice: { include: { client: true, patient: true } }, actor: true },
      orderBy: { paidAt: "desc" },
    }),
    prisma.payment.findMany({ where: { clinicId, paidAt: { gte: previousFrom, lt: previousTo } } }),
    prisma.appointment.findMany({
      where: {
        clinicId,
        startsAt: { gte: filters.from, lt: filters.to },
        ...(filters.branchId ? { branchId: filters.branchId } : {}),
        ...(filters.vetId ? { vetId: filters.vetId } : {}),
        patient: patientWhere,
      },
      include: { patient: { include: { client: true } }, vet: true, branch: true, service: true },
      orderBy: { startsAt: "desc" },
    }),
    prisma.invoice.findMany({
      where: { clinicId, status: { in: ["ISSUED", "OVERDUE", "PAID"] }, issuedAt: { gte: filters.from, lt: filters.to } },
      include: {
        items: true,
        client: true,
        patient: true,
        visit: { include: { vet: true, appointment: { include: { branch: true } } } },
        payments: { orderBy: { paidAt: "desc" }, take: 1, include: { actor: true } },
      },
      orderBy: { issuedAt: "desc" },
    }),
    prisma.vaccination.count({
      where: { clinicId, administeredAt: { gte: filters.from, lt: filters.to }, patient: patientWhere },
    }),
    prisma.vaccination.findMany({
      where: {
        clinicId,
        administeredAt: { gte: filters.from, lt: filters.to },
        ...(filters.vetId ? { vetId: filters.vetId } : {}),
        patient: patientWhere,
      },
      include: { patient: { include: { client: true } }, vet: true },
      orderBy: { administeredAt: "desc" },
    }),
  ]);

  const revenue = payments.reduce((sum, row) => sum + Number(row.amount), 0);
  const previousRevenue = previousPayments.reduce((sum, row) => sum + Number(row.amount), 0);
  const unpaid = invoices
    .filter((invoice) => invoice.status === "ISSUED" || invoice.status === "OVERDUE")
    .reduce((sum, invoice) => sum + invoiceBalance(invoice).remaining, 0);

  const rows: ReportRow[] = [
    ...visits.map((visit) => ({
      id: `visit-${visit.id}`,
      kind: "Vizitë",
      date: formatDateTime(visit.visitedAt),
      occurredAt: visit.visitedAt.toISOString(),
      subject: visit.patient.name,
      detail: `${speciesLabel[visit.patient.species]} · ${visit.visitType} · ${visit.diagnosis || visit.complaint}`,
      amount: "",
      owner: visit.patient.client.fullName,
      vet: visit.vet.fullName,
      branch: visit.appointment?.branch?.name ?? "Pa degë",
      status: visitStatusLabel[visit.status],
      href: `/vizitat/${visit.id}`,
    })),
    ...appointments.map((appointment) => ({
      id: `appointment-${appointment.id}`,
      kind: "Takim",
      date: formatDateTime(appointment.startsAt),
      occurredAt: appointment.startsAt.toISOString(),
      subject: appointment.patient.name,
      detail: `${appointment.service?.name ?? appointment.reason} · ${appointment.reason}`,
      amount: "",
      owner: appointment.patient.client.fullName,
      vet: appointment.vet.fullName,
      branch: appointment.branch?.name ?? "Pa degë",
      status: appointmentStatusLabel[appointment.status],
      href: "/takimet",
    })),
    ...invoices.map((invoice) => ({
      id: `invoice-${invoice.id}`,
      kind: "Faturë",
      date: formatDateTime(invoice.issuedAt),
      occurredAt: invoice.issuedAt.toISOString(),
      subject: invoice.client.fullName,
      detail: `${invoice.number}${invoice.patient ? ` · ${invoice.patient.name}` : ""} · afati ${formatDateTime(invoice.dueAt)}`,
      amount: String(Math.round(invoiceBalance(invoice).total)),
      owner: invoice.client.fullName,
      vet: invoice.visit?.vet.fullName ?? invoice.payments[0]?.actor.fullName ?? "—",
      branch: invoice.visit?.appointment?.branch?.name ?? "—",
      status: invoiceStatusLabel[invoice.status],
      href: `/faturat/${invoice.id}`,
    })),
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      kind: "Pagesë",
      date: formatDateTime(payment.paidAt),
      occurredAt: payment.paidAt.toISOString(),
      subject: payment.invoice.client.fullName,
      detail: `${payment.number} · fatura ${payment.invoice.number} · ${methodLabel[payment.method]}${payment.note ? ` · ${payment.note}` : ""}`,
      amount: String(Math.round(Number(payment.amount))),
      owner: payment.invoice.client.fullName,
      vet: payment.actor.fullName,
      branch: "—",
      status: "E regjistruar",
      href: `/faturat/${payment.invoiceId}`,
    })),
    ...vaccinations.map((item) => ({
      id: `vaccine-${item.id}`,
      kind: "Vaksinë",
      date: formatDateTime(item.administeredAt),
      occurredAt: item.administeredAt.toISOString(),
      subject: item.patient.name,
      detail: `${item.vaccineType} · ${item.manufacturer} · lot ${item.lotNumber}${item.nextDoseAt ? ` · rapeli ${formatDateTime(item.nextDoseAt)}` : ""}`,
      amount: "",
      owner: item.patient.client.fullName,
      vet: item.vet.fullName,
      branch: "—",
      status: "E kryer",
      href: `/pacientet/${item.patientId}?tab=vaksinat`,
    })),
  ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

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

export function reportCsv(rows: ReportRow[]) {
  const header = "Lloji,Data,Subjekti,Pronari,Përgjegjësi,Dega,Statusi,Detaji,Shuma";
  const lines = rows.map((row) => [row.kind, row.date, row.subject, row.owner, row.vet, row.branch, row.status, row.detail, row.amount].map(csvCell).join(","));
  return [header, ...lines].join("\n");
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}
