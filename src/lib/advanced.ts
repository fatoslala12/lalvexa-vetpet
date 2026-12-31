export const surgeryStatusLabel = {
  PLANNED: "E planifikuar",
  PREOP: "Para operacionit",
  IN_PROGRESS: "Në ndërhyrje",
  RECOVERY: "Në rikuperim",
  COMPLETED: "E përfunduar",
  CANCELLED: "E anuluar",
} as const;

export const hospitalStatusLabel = {
  ADMITTED: "Pranuar",
  MONITORING: "Nën monitorim",
  TREATMENT: "Në trajtim",
  RECOVERY: "Në rikuperim",
  READY_DISCHARGE: "Gati për dalje",
  DISCHARGED: "Dalë nga klinika",
} as const;

export const hospitalColumns = [
  "ADMITTED",
  "MONITORING",
  "TREATMENT",
  "RECOVERY",
  "READY_DISCHARGE",
  "DISCHARGED",
] as const;

export const labCategoryLabel = {
  HEMATOLOGY: "Hematologji",
  BIOCHEMISTRY: "Biokimi",
  URINE: "Urinë",
  MICROBIOLOGY: "Mikrobiologji",
  CUSTOM: "E konfigurueshme",
} as const;

export const labStatusLabel = {
  REQUESTED: "E kërkuar",
  COLLECTED: "Mostra e marrë",
  RESULTED: "Me rezultat",
  APPROVED: "E miratuar",
  CANCELLED: "E anuluar",
} as const;

export const imagingLabel = {
  RADIOGRAPH: "Radiografi",
  ULTRASOUND: "Ekografi",
} as const;

export function labFlag(value: string, low?: number | null, high?: number | null) {
  const numeric = Number(value.replace(",", "."));
  if (!Number.isFinite(numeric)) return null;
  if (low != null && numeric < low) return "E ulët";
  if (high != null && numeric > high) return "E lartë";
  if (low != null || high != null) return "Brenda normës";
  return null;
}
