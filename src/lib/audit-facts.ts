import { formatMoney } from "@/lib/format";
import { methodLabel } from "@/lib/finance";

export type ActivityFact = { label: string; value: string };

const metaLabel: Record<string, string> = {
  count: "Numri",
  amount: "Shuma",
  method: "Mënyra",
  payment: "Mandati",
  issued: "Lëshimi",
  estimate: "Preventivi",
  estimateId: "Preventivi",
  draft: "Skica",
  visitId: "Vizita",
  quantity: "Sasia",
  purchase: "Porosia",
  received: "Marrja",
  adjust: "Korrigjimi",
  reason: "Arsyeja",
  delta: "Ndryshimi",
  transfer: "Transferimi",
  cash: "Arka",
  difference: "Diferenca",
  expense: "Shpenzimi",
  service: "Shërbimi",
  package: "Paketa",
  hospital: "Hospitalizimi",
  surgery: "Kirurgjia",
  imaging: "Imazheria",
  pdf: "PDF",
  supplier: "Furnitori",
  permission: "Leja e kërkuar",
};

const permissionLabel: Record<string, string> = {
  VIEW: "Shikim",
  CREATE: "Regjistrim",
  UPDATE: "Ndryshim",
  APPROVE: "Miratim",
  EXPORT: "Eksport",
  ARCHIVE: "Arkivim",
  MANAGE: "Administrim",
};

function metaRecord(meta: unknown) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return {};
  return meta as Record<string, unknown>;
}

function factValue(key: string, value: unknown) {
  if (typeof value === "boolean") return value ? "Po" : "Jo";
  if (key === "amount" && (typeof value === "number" || typeof value === "string")) return formatMoney(Number(value));
  if (key === "method" && typeof value === "string") return methodLabel[value as keyof typeof methodLabel] ?? value;
  if (key === "permission" && typeof value === "string") return permissionLabel[value] ?? value;
  if (key === "cash" && value === "open") return "Hapje";
  if (key === "cash" && value === "close") return "Mbyllje";
  if (value == null || value === "") return "";
  if (typeof value === "object") return "";
  return String(value);
}

export function auditFacts(meta: unknown): ActivityFact[] {
  return Object.entries(metaRecord(meta)).flatMap(([key, value]) => {
    const text = factValue(key, value);
    if (!text) return [];
    return [{ label: metaLabel[key] ?? key, value: text }];
  });
}
