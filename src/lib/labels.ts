import type {
  AppointmentStatus,
  InvoiceStatus,
  PatientStatus,
  Role,
  Sex,
  Species,
} from "@/generated/prisma/client";

export const roleLabel: Record<Role, string> = {
  SUPER_ADMIN: "Super Administrator LalVexa",
  CLINIC_ADMIN: "Administrator Klinike",
  CLINIC_DIRECTOR: "Drejtues Klinike",
  VET: "Mjek Veterinar",
  VET_ASSISTANT: "Asistent Veterinar",
  RECEPTION: "Recepsionist",
  LAB_TECH: "Laborant",
  PHARMACIST: "Farmacist / Menaxher Magazine",
  FINANCE: "Financë",
  PET_OWNER: "Pronar Kafshe",
};

export const speciesLabel: Record<Species, string> = {
  DOG: "Qen",
  CAT: "Mace",
  BIRD: "Zog",
  RABBIT: "Lepur",
  HORSE: "Kalë",
  EXOTIC: "Ekzotike",
  OTHER: "Tjetër",
};

export const sterilizationLabel = {
  INTACT: "I pasterilizuar",
  STERILIZED: "I sterilizuar",
  UNKNOWN: "E panjohur",
} as const;

export const recordKindLabel = {
  VISIT: "Vizitë",
  VACCINE: "Vaksinë",
  TREATMENT: "Trajtim",
  PRESCRIPTION: "Recetë",
  LAB: "Analizë",
  SURGERY: "Kirurgji",
  NOTE: "Shënim",
} as const;

export const sexLabel: Record<Sex, string> = {
  MALE: "Mashkull",
  FEMALE: "Femër",
  UNKNOWN: "E panjohur",
};

export const appointmentStatusLabel: Record<AppointmentStatus, string> = {
  SCHEDULED: "Rezervuar",
  CONFIRMED: "Konfirmuar",
  CHECKED_IN: "Ka mbërritur",
  WAITING: "Në pritje",
  IN_PROGRESS: "Në vizitë",
  COMPLETED: "Përfunduar",
  CANCELLED: "Anuluar",
  NO_SHOW: "Nuk është paraqitur",
};

export const invoiceStatusLabel: Record<InvoiceStatus, string> = {
  DRAFT: "Skicë",
  ISSUED: "E lëshuar",
  PAID: "E paguar",
  OVERDUE: "E vonuar",
  VOID: "E anuluar",
};

export const patientStatusLabel: Record<PatientStatus, string> = {
  ACTIVE: "Aktiv",
  HOSPITALIZED: "I shtruar",
  DECEASED: "I ndjerë",
};
