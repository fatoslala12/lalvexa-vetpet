import type { FiscalState } from "@/generated/prisma/client";

export const INTERNAL_DOCUMENT_NOTICE =
  "Dokument i brendshëm. Nuk është faturë e fiskalizuar dhe nuk ka numër fiskal.";

export function fiscalLabel(state: FiscalState, fiscalNumber?: string | null) {
  if (state === "FISCALIZED" && fiscalNumber) return `E fiskalizuar · ${fiscalNumber}`;
  return "E pafiskalizuar";
}

export function presentAsFiscalInvoice(state: FiscalState, fiscalNumber?: string | null) {
  return state === "FISCALIZED" && Boolean(fiscalNumber);
}

export function fiscalizationBlockedReason() {
  return "Fiskalizimi në Shqipëri kërkon verifikimin e kërkesave ligjore dhe një integrim të autorizuar. Deri atëherë dokumentet mbeten të brendshme.";
}
