import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

export async function nextPatientCode(clinicId: string) {
  const count = await prisma.patient.count({ where: { clinicId } });
  return `VP-${String(count + 1).padStart(6, "0")}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export function newQrToken() {
  return randomBytes(18).toString("hex");
}

export function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

export const DEFAULT_SPECIES = [
  { code: "DOG", name: "Qen" },
  { code: "CAT", name: "Mace" },
  { code: "RABBIT", name: "Lepur" },
  { code: "BIRD", name: "Zog" },
  { code: "HORSE", name: "Kalë" },
  { code: "EXOTIC", name: "Kafshë ekzotike" },
  { code: "OTHER", name: "Tjetër" },
] as const;

const SPECIES_CODES = new Set(DEFAULT_SPECIES.map((item) => item.code));

export function speciesFromCode(code: string) {
  const normalized = code.trim().toUpperCase();
  if (SPECIES_CODES.has(normalized as (typeof DEFAULT_SPECIES)[number]["code"])) {
    return normalized as (typeof DEFAULT_SPECIES)[number]["code"];
  }
  return "OTHER" as const;
}

export async function ensureClinicSpecies(clinicId: string) {
  const existing = await prisma.clinicSpecies.count({ where: { clinicId } });
  if (existing > 0) return;
  await prisma.clinicSpecies.createMany({
    data: DEFAULT_SPECIES.map((item) => ({ clinicId, code: item.code, name: item.name })),
  });
}
