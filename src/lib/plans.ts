export const MODULES = [
  { id: "appointments", label: "Takimet", hrefs: ["/takimet", "/pritja"] },
  { id: "patients", label: "Kafshët", hrefs: ["/pacientet"] },
  { id: "clients", label: "Pronarët", hrefs: ["/klientet"] },
  { id: "clinical", label: "Kartela klinike", hrefs: ["/vizitat", "/vaksinat", "/kirurgjia", "/hospitalizimi", "/imazheria", "/asistenti"] },
  { id: "lab", label: "Laboratori", hrefs: ["/laboratori"] },
  { id: "pharmacy", label: "Farmacia", hrefs: ["/farmacia"] },
  { id: "invoices", label: "Financat", hrefs: ["/faturat"] },
  { id: "reports", label: "Raportet", hrefs: ["/raportet"] },
  { id: "petshop", label: "Pet Shop", hrefs: ["/petshop"] },
  { id: "portal", label: "Portali i pronarit", hrefs: [] },
] as const;

export type ModuleId = (typeof MODULES)[number]["id"];

export const PLAN_CODES = ["basic", "professional", "enterprise"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];

export function isPlanCode(value: string): value is PlanCode {
  return PLAN_CODES.includes(value as PlanCode);
}

export function parseModules(value: unknown): ModuleId[] {
  if (!Array.isArray(value)) return MODULES.map((item) => item.id);
  const allowed = new Set(MODULES.map((item) => item.id));
  return value.filter((item): item is ModuleId => typeof item === "string" && allowed.has(item as ModuleId));
}

export function hrefAllowedByModules(href: string, modules: ModuleId[]) {
  const path = href.split("#")[0];
  const owner = MODULES.find((item) => item.hrefs.some((entry) => path === entry || path.startsWith(`${entry}/`)));
  if (!owner) return true;
  return modules.includes(owner.id);
}

export const MODULE_FOR_RESOURCE: Partial<Record<string, ModuleId>> = {
  appointments: "appointments",
  patients: "patients",
  clients: "clients",
  clinical_records: "clinical",
  lab: "lab",
  pharmacy: "pharmacy",
  invoices: "invoices",
  reports: "reports",
};

export function planLabel(plan: string) {
  if (plan === "basic" || plan === "Basic") return "Basic";
  if (plan === "professional" || plan === "Professional") return "Professional";
  if (plan === "enterprise" || plan === "Enterprise") return "Enterprise";
  return plan;
}
