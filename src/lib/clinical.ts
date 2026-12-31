import type { SessionUser } from "@/lib/auth";
import { userCan } from "@/lib/auth";

export function canWriteClinical(user: SessionUser) {
  return userCan(user, "clinical_records", "CREATE") || userCan(user, "clinical_records", "UPDATE");
}

export function canApproveClinical(user: SessionUser) {
  return user.role === "VET" || userCan(user, "clinical_records", "APPROVE");
}

export function isClinicalStaff(user: SessionUser) {
  return Boolean(user.clinicId) && user.role !== "PET_OWNER" && user.role !== "SUPER_ADMIN";
}

export const visitStatusLabel = {
  DRAFT: "Draft",
  FINALIZED: "Finalizuar",
} as const;

export const vaccinePlanLabel = {
  PROPOSED: "Propozuar",
  APPROVED: "E planifikuar",
  DONE: "E kryer",
  CANCELLED: "E anuluar",
} as const;

export const preventiveLabel = {
  DEWORMING: "Dehelmintizim",
  PERIODIC: "Kontroll periodik",
  ANTIPARASITIC: "Trajtim antiparazitar",
} as const;

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
