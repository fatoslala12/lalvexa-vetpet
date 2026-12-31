import type { PermissionAction, Role } from "@/generated/prisma/client";

export const ACTIONS = ["VIEW", "CREATE", "UPDATE", "APPROVE", "EXPORT", "ARCHIVE", "MANAGE"] as const;
export type Action = (typeof ACTIONS)[number];

export const RESOURCES = [
  "platform_clinics",
  "subscriptions",
  "clinic_settings",
  "staff",
  "branches",
  "patients",
  "clients",
  "appointments",
  "clinical_records",
  "invoices",
  "reports",
  "lab",
  "pharmacy",
  "audit",
  "sessions",
  "tasks",
] as const;
export type Resource = (typeof RESOURCES)[number];

const ALL: Action[] = [...ACTIONS];
const READ: Action[] = ["VIEW"];
const WRITE: Action[] = ["VIEW", "CREATE", "UPDATE"];
const OPS: Action[] = ["VIEW", "CREATE", "UPDATE", "APPROVE", "EXPORT"];

type Matrix = Partial<Record<Resource, Action[]>>;

const matrix: Record<Role, Matrix> = {
  SUPER_ADMIN: {
    platform_clinics: ALL,
    subscriptions: ALL,
    clinic_settings: ["VIEW", "UPDATE", "MANAGE"],
    staff: ["VIEW", "MANAGE"],
    branches: ["VIEW", "MANAGE"],
    audit: ["VIEW", "EXPORT"],
    sessions: ALL,
  },
  CLINIC_ADMIN: {
    clinic_settings: ALL,
    staff: ALL,
    branches: ALL,
    patients: ALL,
    clients: ALL,
    appointments: ALL,
    clinical_records: ALL,
    invoices: ALL,
    reports: ALL,
    lab: ALL,
    pharmacy: ALL,
    audit: ["VIEW", "EXPORT"],
    sessions: ALL,
    tasks: ALL,
  },
  CLINIC_DIRECTOR: {
    clinic_settings: ["VIEW", "UPDATE"],
    staff: ["VIEW", "UPDATE", "APPROVE"],
    branches: ["VIEW", "UPDATE"],
    patients: OPS,
    clients: OPS,
    appointments: OPS,
    clinical_records: OPS,
    invoices: OPS,
    reports: ["VIEW", "EXPORT", "APPROVE"],
    lab: OPS,
    pharmacy: OPS,
    audit: ["VIEW"],
    sessions: ["VIEW", "MANAGE"],
    tasks: ALL,
  },
  VET: {
    patients: WRITE,
    clients: READ,
    appointments: ["VIEW", "UPDATE"],
    clinical_records: WRITE,
    invoices: READ,
    reports: READ,
    lab: ["VIEW", "CREATE"],
    sessions: ["VIEW", "MANAGE"],
    tasks: WRITE,
  },
  VET_ASSISTANT: {
    patients: ["VIEW", "UPDATE"],
    clients: READ,
    appointments: ["VIEW", "UPDATE"],
    clinical_records: ["VIEW", "CREATE"],
    lab: READ,
    sessions: ["VIEW", "MANAGE"],
    tasks: WRITE,
  },
  RECEPTION: {
    patients: WRITE,
    clients: WRITE,
    appointments: ["VIEW", "CREATE", "UPDATE", "ARCHIVE"],
    invoices: READ,
    sessions: ["VIEW", "MANAGE"],
    tasks: WRITE,
  },
  LAB_TECH: {
    patients: READ,
    clinical_records: READ,
    lab: WRITE,
    sessions: ["VIEW", "MANAGE"],
    tasks: WRITE,
  },
  PHARMACIST: {
    pharmacy: ALL,
    invoices: READ,
    sessions: ["VIEW", "MANAGE"],
    tasks: WRITE,
  },
  FINANCE: {
    clients: READ,
    invoices: ALL,
    reports: ["VIEW", "EXPORT"],
    sessions: ["VIEW", "MANAGE"],
    tasks: WRITE,
  },
  PET_OWNER: {
    patients: READ,
    appointments: READ,
    clinical_records: READ,
    invoices: READ,
    sessions: ["VIEW", "MANAGE"],
  },
};

export type Grant = { resource: string; action: PermissionAction; allowed: boolean };

export function can(
  role: Role,
  resource: Resource,
  action: Action,
  grants: Grant[] = [],
) {
  const override = grants.find((grant) => grant.resource === resource && grant.action === action);
  if (override) return override.allowed;
  return matrix[role][resource]?.includes(action) ?? false;
}

export function permissionsFor(role: Role, grants: Grant[] = []) {
  return RESOURCES.flatMap((resource) =>
    ACTIONS.filter((action) => can(role, resource, action, grants)).map((action) => ({ resource, action })),
  );
}

export const actionLabel: Record<Action, string> = {
  VIEW: "Shiko",
  CREATE: "Krijo",
  UPDATE: "Modifiko",
  APPROVE: "Mirato",
  EXPORT: "Eksporto",
  ARCHIVE: "Arkivo",
  MANAGE: "Menaxho",
};

export const resourceLabel: Record<Resource, string> = {
  platform_clinics: "Klinikat",
  subscriptions: "Abonimet",
  clinic_settings: "Konfigurimi i klinikës",
  staff: "Personeli",
  branches: "Degët",
  patients: "Kafshët",
  clients: "Pronarët",
  appointments: "Takimet",
  clinical_records: "Kartelat klinike",
  invoices: "Faturat",
  reports: "Raportet",
  lab: "Laboratori",
  pharmacy: "Farmacia",
  audit: "Regjistri i auditimit",
  sessions: "Sesionet",
  tasks: "Detyrat",
};
