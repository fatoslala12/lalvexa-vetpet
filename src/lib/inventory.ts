export const categoryLabel = {
  MEDICINE: "Medikamente",
  VACCINE: "Vaksina",
  MEDICAL_SUPPLY: "Materiale mjekësore",
  STATIONERY: "Kancelari",
  PET_FOOD: "Ushqime për kafshë",
  ACCESSORY: "Aksesorë",
  HYGIENE: "Produkte higjienike",
  OTHER: "Produkte të tjera",
} as const;

export const moveLabel = {
  IN: "Hyrje",
  OUT: "Dalje",
  TRANSFER: "Transferim",
  ADJUST: "Korrigjim",
  COUNT: "Inventarizim",
  VISIT: "Vizitë",
  SALE: "Shitje",
} as const;

export const categories = Object.keys(categoryLabel) as Array<keyof typeof categoryLabel>;

export function expiryBucket(expiresAt: Date | null, now = new Date()) {
  if (!expiresAt) return null;
  const days = Math.ceil((expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
  if (days < 0) return "Skaduar";
  if (days <= 30) return "30 ditë";
  if (days <= 60) return "60 ditë";
  if (days <= 90) return "90 ditë";
  return null;
}
