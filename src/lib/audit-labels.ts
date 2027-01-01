export const auditActionLabel: Record<string, string> = {
  LOGIN: "Hyrje në sistem",
  LOGIN_FAILED: "Hyrje e dështuar",
  LOGIN_2FA_FAILED: "Verifikimi me dy hapa dështoi",
  LOGOUT: "Dalje nga sistemi",
  UPDATE: "Përditësim",
  CREATE: "Regjistrim",
  DELETE: "Fshirje",
  VIEW: "Shikim",
  EXPORT: "Eksport",
  MANAGE: "Administrim",
  APPROVE: "Miratim",
  DENY: "Refuzim aksesi",
  ARCHIVE: "Arkivim",
  SESSIONS_REVOKED: "Sesionet e tjera u mbyllën",
  SESSION_REVOKED: "Sesioni u mbyll",
  "2FA_SETUP": "Nisja e verifikimit me dy hapa",
  "2FA_ENABLED": "Verifikimi me dy hapa u aktivizua",
  "2FA_DISABLED": "Verifikimi me dy hapa u çaktivizua",
  PASSWORD_RESET: "Fjalëkalimi u rivendos",
  PASSWORD_RESET_REQUESTED: "Kërkesë për rivendosje fjalëkalimi",
};

export const auditResourceLabel: Record<string, string> = {
  sessions: "Sesionet",
  patients: "Kafshët",
  clients: "Pronarët",
  appointments: "Takimet",
  clinical_records: "Kartelat klinike",
  invoices: "Faturat",
  payments: "Pagesat",
  pharmacy: "Farmacia",
  inventory: "Magazina",
  staff: "Personeli",
  clinic_settings: "Konfigurimi i klinikës",
  tasks: "Detyrat",
  notifications: "Njoftimet",
  reports: "Raportet",
  audit: "Regjistri i auditimit",
  lab: "Laboratori",
  platform_clinics: "Klinikat",
  subscriptions: "Abonimet",
  branches: "Degët",
};

export function auditActionText(action: string) {
  return auditActionLabel[action] ?? action;
}

export function auditResourceText(resource: string) {
  return auditResourceLabel[resource] ?? resource;
}
