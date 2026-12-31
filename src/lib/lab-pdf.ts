import { existsSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { formatDateTime } from "@/lib/format";

export function renderLabPdf(input: {
  clinic: { name: string; nipt: string | null; address: string; city: string; phone: string; email: string };
  patient: { name: string; species: string; owner: string };
  testName: string;
  barcode: string | null;
  approvedAt: Date | null;
  approver: string | null;
  results: Array<{ analyte: string; value: string; unit: string; refLow: string | null; refHigh: string | null; flag: string | null }>;
}) {
  const doc = new PDFDocument({ size: "A4", margin: 48 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(chunk as Buffer));
  const regular = path.join(process.cwd(), "public/fonts/DejaVuSans.ttf");
  const bold = path.join(process.cwd(), "public/fonts/DejaVuSans-Bold.ttf");
  const logo = path.join(process.cwd(), "public/brand/lalvexa-vetpet-horizontal.png");
  if (existsSync(logo)) {
    doc.image(logo, 48, 42, { fit: [150, 48] });
    doc.moveDown(2.4);
  }
  doc.font(bold).fontSize(13).text(input.clinic.name);
  doc.font(regular).fontSize(10).text(`${input.clinic.address}, ${input.clinic.city}`);
  doc.text(`Tel: ${input.clinic.phone} · ${input.clinic.email}`);
  if (input.clinic.nipt) doc.text(`NIPT: ${input.clinic.nipt}`);
  doc.moveDown();
  doc.font(bold).fontSize(14).text("Rezultat laboratori");
  doc.font(regular).fontSize(10);
  doc.text(`Kafsha: ${input.patient.name} · ${input.patient.species}`);
  doc.text(`Pronari: ${input.patient.owner}`);
  doc.text(`Analiza: ${input.testName}`);
  doc.text(`Barkodi: ${input.barcode ?? "—"}`);
  doc.moveDown();
  for (const row of input.results) {
    doc.font(bold).text(`${row.analyte}: ${row.value} ${row.unit}`);
    doc.font(regular).text(`Referenca: ${row.refLow ?? "—"} – ${row.refHigh ?? "—"} · ${row.flag ?? "Pa flamur"}`);
  }
  doc.moveDown();
  doc.text(`Miratuar: ${input.approvedAt ? formatDateTime(input.approvedAt) : "Pa miratim"} · ${input.approver ?? ""}`);
  doc.end();
  return new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}
