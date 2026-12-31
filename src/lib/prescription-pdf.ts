import { existsSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { formatDate } from "@/lib/format";

type PdfInput = {
  clinic: { name: string; nipt: string | null; address: string; city: string; phone: string; email: string; logoPath?: string | null };
  patient: { name: string; speciesLabel: string; breed: string; owner: string };
  vetName: string;
  issuedAt: Date;
  notes: string | null;
  items: Array<{ medication: string; dose: string; form: string; frequency: string; duration: string; instructions: string }>;
};

export function renderPrescriptionPdf(input: PdfInput) {
  const doc = new PDFDocument({ size: "A4", margin: 48 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(chunk as Buffer));

  const regular = path.join(process.cwd(), "public/fonts/DejaVuSans.ttf");
  const bold = path.join(process.cwd(), "public/fonts/DejaVuSans-Bold.ttf");
  const clinicLogo = input.clinic.logoPath && existsSync(input.clinic.logoPath) ? input.clinic.logoPath : null;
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
  doc.moveDown(0.6);
  doc.font(bold).fontSize(13).fillColor("#0f172a").text(input.clinic.name);
  doc.font(regular).fontSize(10).fillColor("#334155");
  doc.text(`${input.clinic.address}, ${input.clinic.city}`);
  doc.text(`Tel: ${input.clinic.phone} · ${input.clinic.email}`);
  if (input.clinic.nipt) doc.text(`NIPT: ${input.clinic.nipt}`);
  doc.moveDown();
  doc.font(bold).fontSize(14).fillColor("#0f172a").text("Recetë veterinare");
  doc.font(regular).fontSize(10).text(`Data: ${formatDate(input.issuedAt)}`);
  doc.moveDown(0.5);
  doc.text(`Kafsha: ${input.patient.name} · ${input.patient.speciesLabel} · ${input.patient.breed}`);
  doc.text(`Pronari: ${input.patient.owner}`);
  doc.text(`Mjeku përshkrues: ${input.vetName}`);
  doc.moveDown();

  input.items.forEach((item, index) => {
    doc.font(bold).fontSize(11).text(`${index + 1}. ${item.medication}`);
    doc.font(regular).fontSize(10);
    doc.text(`Doza: ${item.dose}`);
    doc.text(`Forma: ${item.form}`);
    doc.text(`Frekuenca: ${item.frequency}`);
    doc.text(`Kohëzgjatja: ${item.duration}`);
    doc.text(`Udhëzimet: ${item.instructions}`);
    doc.moveDown(0.4);
  });

  if (input.notes) {
    doc.moveDown(0.4);
    doc.font(bold).text("Shënime");
    doc.font(regular).text(input.notes);
  }

  doc.moveDown(1.5);
  doc.font(regular).fontSize(9).fillColor("#64748b").text("Kjo recetë është lëshuar nga veterineri përgjegjës. Dozat nuk vendosen automatikisht.");
  doc.end();

  return new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}
