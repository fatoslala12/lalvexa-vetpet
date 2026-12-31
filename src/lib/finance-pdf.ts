import { existsSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { INTERNAL_DOCUMENT_NOTICE, fiscalLabel } from "@/lib/fiscalization";
import type { FiscalState } from "@/generated/prisma/client";

type ClinicHead = { name: string; nipt: string | null; address: string; city: string; phone: string; email: string; logoPath?: string | null };

function startDoc(clinic: ClinicHead, title: string) {
  const doc = new PDFDocument({ size: "A4", margin: 48 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(chunk as Buffer));
  const regular = path.join(process.cwd(), "public/fonts/DejaVuSans.ttf");
  const bold = path.join(process.cwd(), "public/fonts/DejaVuSans-Bold.ttf");
  const clinicLogo = clinic.logoPath && existsSync(clinic.logoPath) ? clinic.logoPath : null;
  const brandLogo = path.join(process.cwd(), "public/brand/lalvexa-vetpet-horizontal.png");
  const logo = clinicLogo ?? (existsSync(brandLogo) ? brandLogo : null);
  if (logo) {
    try {
      doc.image(logo, 48, 42, { fit: [150, 48] });
      doc.moveDown(2.4);
    } catch {
      doc.font(bold).fontSize(16).fillColor("#0f3d3a").text("LalVexa VetPet");
    }
  } else {
    doc.font(bold).fontSize(16).fillColor("#0f3d3a").text("LalVexa VetPet");
  }
  doc.font(regular).fontSize(10).fillColor("#334155").text("Teknologji për një kujdes më të mirë.");
  doc.moveDown(0.5);
  doc.font(bold).fontSize(13).fillColor("#0f172a").text(clinic.name);
  doc.font(regular).fontSize(10).fillColor("#334155");
  doc.text(`${clinic.address}, ${clinic.city}`);
  doc.text(`Tel: ${clinic.phone} · ${clinic.email}`);
  if (clinic.nipt) doc.text(`NIPT: ${clinic.nipt}`);
  doc.moveDown();
  doc.font(bold).fontSize(15).fillColor("#0f172a").text(title);
  return { doc, regular, bold, done: () => new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  }) };
}

function notice(doc: PDFKit.PDFDocument, regular: string, state?: FiscalState, fiscalNumber?: string | null) {
  doc.moveDown();
  doc.font(regular).fontSize(9).fillColor("#9a3412").text(INTERNAL_DOCUMENT_NOTICE);
  if (state) doc.text(`Statusi fiskal: ${fiscalLabel(state, fiscalNumber)}`);
  doc.fillColor("#64748b").text("Ky dokument nuk zëvendëson faturën e fiskalizuar.");
}

export function renderEstimatePdf(input: {
  clinic: ClinicHead;
  number: string;
  client: string;
  patient?: string | null;
  validUntil: Date;
  notes: string;
  discountAmount: number;
  lines: Array<{ description: string; quantity: number; unitPrice: number; taxRate: number }>;
  total: number;
}) {
  const { doc, regular, bold, done } = startDoc(input.clinic, `Preventiv ${input.number}`);
  doc.font(regular).fontSize(10).fillColor("#334155");
  doc.text(`Klienti: ${input.client}`);
  if (input.patient) doc.text(`Kafsha: ${input.patient}`);
  doc.text(`I vlefshëm deri: ${formatDate(input.validUntil)}`);
  doc.moveDown();
  for (const line of input.lines) {
    const net = line.quantity * line.unitPrice;
    doc.font(bold).fontSize(11).fillColor("#0f172a").text(line.description);
    doc.font(regular).fontSize(10).fillColor("#334155").text(`${line.quantity} × ${formatMoney(line.unitPrice)} · TVSH ${line.taxRate}% · ${formatMoney(net + net * line.taxRate / 100)}`);
  }
  doc.moveDown();
  if (input.discountAmount > 0) doc.text(`Zbritje: ${formatMoney(input.discountAmount)}`);
  doc.font(bold).text(`Totali: ${formatMoney(input.total)}`);
  if (input.notes) {
    doc.moveDown(0.4);
    doc.font(regular).text(input.notes);
  }
  notice(doc, regular);
  return done();
}

export function renderInvoicePdf(input: {
  clinic: ClinicHead;
  number: string;
  client: string;
  patient?: string | null;
  issuedAt: Date;
  status: string;
  fiscalState: FiscalState;
  fiscalNumber?: string | null;
  discountAmount: number;
  paidAmount: number;
  total: number;
  items: Array<{ description: string; quantity: number; unitPrice: number; taxRate: number }>;
}) {
  const { doc, regular, bold, done } = startDoc(input.clinic, `Faturë e brendshme ${input.number}`);
  doc.font(regular).fontSize(10).fillColor("#334155");
  doc.text(`Klienti: ${input.client}`);
  if (input.patient) doc.text(`Kafsha: ${input.patient}`);
  doc.text(`Data: ${formatDate(input.issuedAt)} · ${input.status}`);
  doc.moveDown();
  for (const item of input.items) {
    const net = item.quantity * item.unitPrice;
    doc.font(bold).fontSize(11).fillColor("#0f172a").text(item.description);
    doc.font(regular).fontSize(10).fillColor("#334155").text(`${item.quantity} × ${formatMoney(item.unitPrice)} · TVSH ${item.taxRate}% · ${formatMoney(net + net * item.taxRate / 100)}`);
  }
  doc.moveDown();
  if (input.discountAmount > 0) doc.font(regular).text(`Zbritje: ${formatMoney(input.discountAmount)}`);
  doc.font(bold).fillColor("#0f172a").text(`Totali: ${formatMoney(input.total)}`);
  doc.font(regular).text(`E arkëtuar: ${formatMoney(input.paidAmount)} · Mbetur: ${formatMoney(Math.max(0, input.total - input.paidAmount))}`);
  notice(doc, regular, input.fiscalState, input.fiscalNumber);
  return done();
}

export function renderPaymentPdf(input: {
  clinic: ClinicHead;
  number: string;
  invoiceNumber: string;
  client: string;
  method: string;
  amount: number;
  paidAt: Date;
  actor: string;
  note: string;
}) {
  const { doc, regular, bold, done } = startDoc(input.clinic, `Mandat pagese ${input.number}`);
  doc.font(regular).fontSize(10).fillColor("#334155");
  doc.text(`Fatura e brendshme: ${input.invoiceNumber}`);
  doc.text(`Klienti: ${input.client}`);
  doc.text(`Data: ${formatDateTime(input.paidAt)}`);
  doc.text(`Metoda: ${input.method}`);
  doc.text(`Arkëtuar nga: ${input.actor}`);
  doc.moveDown();
  doc.font(bold).fontSize(13).fillColor("#0f172a").text(`Shuma: ${formatMoney(input.amount)}`);
  if (input.note) doc.font(regular).fontSize(10).text(input.note);
  notice(doc, regular);
  return done();
}

export function renderFinanceReportPdf(input: {
  clinic: ClinicHead;
  from: Date;
  to: Date;
  revenue: number;
  expenses: number;
  margin: number;
  receivables: number;
  refunded: number;
  expenseRows: Array<{ spentAt: Date; description: string; amount: number; category: string }>;
}) {
  const { doc, regular, bold, done } = startDoc(input.clinic, "Raport financiar");
  doc.font(regular).fontSize(10).fillColor("#334155");
  doc.text(`Periudha: ${formatDate(input.from)} – ${formatDate(input.to)}`);
  doc.moveDown();
  doc.font(bold).text(`Të ardhura neto: ${formatMoney(input.revenue)}`);
  doc.text(`Rimbursime: ${formatMoney(input.refunded)}`);
  doc.text(`Shpenzime: ${formatMoney(input.expenses)}`);
  doc.text(`Marzhi: ${formatMoney(input.margin)}`);
  doc.text(`Detyrime të papaguara: ${formatMoney(input.receivables)}`);
  doc.moveDown();
  doc.font(bold).text("Shpenzimet");
  doc.font(regular);
  if (input.expenseRows.length === 0) doc.text("Nuk ka shpenzime në këtë periudhë.");
  for (const row of input.expenseRows) {
    doc.text(`${formatDate(row.spentAt)} · ${row.category} · ${row.description} · ${formatMoney(row.amount)}`);
  }
  notice(doc, regular);
  return done();
}

export function renderCashReportPdf(input: {
  clinic: ClinicHead;
  branch: string;
  openedAt: Date;
  closedAt?: Date | null;
  openingFloat: number;
  expectedCash: number;
  countedCash?: number | null;
  difference?: number | null;
  lines: string[];
}) {
  const { doc, regular, bold, done } = startDoc(input.clinic, "Raporti ditor i arkës");
  doc.font(regular).fontSize(10).fillColor("#334155");
  doc.text(`Dega: ${input.branch}`);
  doc.text(`Hapur: ${formatDateTime(input.openedAt)}`);
  if (input.closedAt) doc.text(`Mbyllur: ${formatDateTime(input.closedAt)}`);
  doc.moveDown();
  doc.font(bold).text(`Gjendja fillestare: ${formatMoney(input.openingFloat)}`);
  doc.text(`Pritet në arkë: ${formatMoney(input.expectedCash)}`);
  if (input.countedCash != null) doc.text(`E numëruar: ${formatMoney(input.countedCash)}`);
  if (input.difference != null) doc.text(`Diferenca: ${formatMoney(input.difference)}`);
  doc.moveDown();
  doc.font(regular);
  if (input.lines.length === 0) doc.text("Nuk ka lëvizje cash në këtë arkë.");
  for (const line of input.lines) doc.text(line);
  notice(doc, regular);
  return done();
}
