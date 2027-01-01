import { prisma } from "@/lib/prisma";
import { formatDateTime, formatMoney } from "@/lib/format";
import { invoiceBalance } from "@/lib/finance";
import { auditActionText, auditResourceText } from "@/lib/audit-labels";
import { auditFacts, type ActivityFact } from "@/lib/audit-facts";
import { roleLabel } from "@/lib/labels";
import type { Role } from "@/generated/prisma/client";

export type { ActivityFact };

export type ActivityEvent = {
  id: string;
  action: string;
  resource: string;
  title: string;
  summary: string;
  actor: string;
  role: string;
  at: string;
  ip: string | null;
  href: string | null;
  facts: ActivityFact[];
};

type AuditRow = {
  id: string;
  action: string;
  resource: string;
  resourceId: string | null;
  meta: unknown;
  ip: string | null;
  createdAt: Date;
  actor: { fullName: string; role: Role } | null;
};

function idsFor(rows: AuditRow[], resource: string) {
  return [...new Set(rows.filter((row) => row.resource === resource && row.resourceId).map((row) => row.resourceId as string))];
}

export async function describeAuditLogs(clinicId: string, rows: AuditRow[]): Promise<ActivityEvent[]> {
  const invoiceIds = idsFor(rows, "invoices");
  const visitIds = idsFor(rows, "clinical_records");
  const patientIds = idsFor(rows, "patients");
  const clientIds = idsFor(rows, "clients");
  const pharmacyIds = idsFor(rows, "pharmacy");
  const appointmentIds = idsFor(rows, "appointments");
  const labIds = idsFor(rows, "lab");

  const [invoices, visits, records, patients, clients, items, orders, appointments, labs] = await Promise.all([
    invoiceIds.length
      ? prisma.invoice.findMany({
          where: { clinicId, id: { in: invoiceIds } },
          include: { client: true, patient: true, items: true },
        })
      : [],
    visitIds.length
      ? prisma.visit.findMany({
          where: { clinicId, id: { in: visitIds } },
          include: { patient: true, vet: true },
        })
      : [],
    visitIds.length
      ? prisma.medicalRecord.findMany({
          where: { clinicId, id: { in: visitIds } },
          include: { patient: true },
        })
      : [],
    patientIds.length ? prisma.patient.findMany({ where: { clinicId, id: { in: patientIds } }, include: { client: true } }) : [],
    clientIds.length ? prisma.client.findMany({ where: { clinicId, id: { in: clientIds } } }) : [],
    pharmacyIds.length ? prisma.inventoryItem.findMany({ where: { clinicId, id: { in: pharmacyIds } } }) : [],
    pharmacyIds.length ? prisma.purchaseOrder.findMany({ where: { clinicId, id: { in: pharmacyIds } }, include: { supplier: true, branch: true } }) : [],
    appointmentIds.length
      ? prisma.appointment.findMany({
          where: { clinicId, id: { in: appointmentIds } },
          include: { patient: true, vet: true, branch: true },
        })
      : [],
    labIds.length ? prisma.labOrder.findMany({ where: { clinicId, id: { in: labIds } }, include: { patient: true, test: true } }) : [],
  ]);

  const invoiceMap = new Map(invoices.map((item) => [item.id, item]));
  const visitMap = new Map(visits.map((item) => [item.id, item]));
  const recordMap = new Map(records.map((item) => [item.id, item]));
  const patientMap = new Map(patients.map((item) => [item.id, item]));
  const clientMap = new Map(clients.map((item) => [item.id, item]));
  const itemMap = new Map(items.map((item) => [item.id, item]));
  const orderMap = new Map(orders.map((item) => [item.id, item]));
  const appointmentMap = new Map(appointments.map((item) => [item.id, item]));
  const labMap = new Map(labs.map((item) => [item.id, item]));

  return rows.map((row) => {
    const facts = auditFacts(row.meta);
    let subject = "";
    let href: string | null = null;

    if (row.resourceId && row.resource === "invoices") {
      const invoice = invoiceMap.get(row.resourceId);
      if (invoice) {
        subject = `${invoice.number} · ${invoice.client.fullName}${invoice.patient ? ` · ${invoice.patient.name}` : ""}`;
        href = `/faturat/${invoice.id}`;
        facts.unshift(
          { label: "Dokumenti", value: invoice.number },
          { label: "Pronari", value: invoice.client.fullName },
          { label: "Totali", value: formatMoney(invoiceBalance(invoice).total) },
        );
      }
    } else if (row.resourceId && row.resource === "clinical_records") {
      const visit = visitMap.get(row.resourceId);
      const record = recordMap.get(row.resourceId);
      if (visit) {
        subject = `${visit.patient.name} · ${visit.complaint}`;
        href = `/vizitat/${visit.id}`;
        facts.unshift(
          { label: "Pacienti", value: visit.patient.name },
          { label: "Veterineri", value: visit.vet.fullName },
          { label: "Arsyeja", value: visit.complaint },
        );
      } else if (record) {
        subject = `${record.patient.name} · ${record.title}`;
        href = `/pacientet/${record.patientId}?tab=historiku`;
        facts.unshift({ label: "Pacienti", value: record.patient.name }, { label: "Shënimi", value: record.title });
      }
    } else if (row.resourceId && row.resource === "patients") {
      const patient = patientMap.get(row.resourceId);
      if (patient) {
        subject = `${patient.name} · ${patient.client.fullName}`;
        href = `/pacientet/${patient.id}`;
        facts.unshift({ label: "Kafsha", value: patient.name }, { label: "Pronari", value: patient.client.fullName });
      }
    } else if (row.resourceId && row.resource === "clients") {
      const client = clientMap.get(row.resourceId);
      if (client) {
        subject = `${client.fullName} · ${client.phone}`;
        href = `/klientet/${client.id}`;
        facts.unshift({ label: "Pronari", value: client.fullName }, { label: "Telefoni", value: client.phone });
      }
    } else if (row.resourceId && row.resource === "pharmacy") {
      const item = itemMap.get(row.resourceId);
      const order = orderMap.get(row.resourceId);
      if (item) {
        subject = `${item.name} · ${item.sku}`;
        href = `/farmacia/${item.id}`;
        facts.unshift({ label: "Produkti", value: item.name }, { label: "Kodi", value: item.sku });
      } else if (order) {
        subject = `${order.supplier.name} · ${order.branch.name}`;
        href = "/farmacia?tab=porosite";
        facts.unshift(
          { label: "Furnitori", value: order.supplier.name },
          { label: "Dega", value: order.branch.name },
          { label: "Porositur", value: formatDateTime(order.orderedAt) },
        );
      }
    } else if (row.resourceId && row.resource === "appointments") {
      const appointment = appointmentMap.get(row.resourceId);
      if (appointment) {
        subject = `${appointment.patient.name} · ${formatDateTime(appointment.startsAt)}`;
        href = "/takimet";
        facts.unshift(
          { label: "Pacienti", value: appointment.patient.name },
          { label: "Veterineri", value: appointment.vet.fullName },
          { label: "Dega", value: appointment.branch?.name ?? "Pa degë" },
        );
      }
    } else if (row.resourceId && row.resource === "lab") {
      const lab = labMap.get(row.resourceId);
      if (lab) {
        subject = `${lab.patient.name} · ${lab.test.name}`;
        href = "/laboratori";
        facts.unshift({ label: "Pacienti", value: lab.patient.name }, { label: "Analiza", value: lab.test.name });
      }
    }

    const actor = row.actor?.fullName ?? "Sistemi";
    const action = auditActionText(row.action);
    const resource = auditResourceText(row.resource);
    return {
      id: row.id,
      action: row.action,
      resource: row.resource,
      title: subject ? `${action} · ${subject}` : `${action} · ${resource}`,
      summary: `${actor} kreu veprimin «${action}» te ${resource}.`,
      actor,
      role: row.actor ? roleLabel[row.actor.role] : "Sistemi",
      at: formatDateTime(row.createdAt),
      ip: row.ip,
      href,
      facts: facts.slice(0, 8),
    };
  });
}
