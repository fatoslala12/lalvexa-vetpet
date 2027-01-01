import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import path from "node:path";
import { formatDate, formatMoney } from "@/lib/format";

export async function reportWorkbook(rows: { kind: string; date: string; subject: string; owner: string; vet: string; branch: string; status: string; detail: string; amount: string }[]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Raporti");
  sheet.columns = [
    { header: "Lloji", key: "kind", width: 16 },
    { header: "Data", key: "date", width: 22 },
    { header: "Subjekti", key: "subject", width: 24 },
    { header: "Pronari", key: "owner", width: 24 },
    { header: "Përgjegjësi", key: "vet", width: 22 },
    { header: "Dega", key: "branch", width: 18 },
    { header: "Statusi", key: "status", width: 16 },
    { header: "Detaji", key: "detail", width: 48 },
    { header: "Shuma", key: "amount", width: 12 },
  ];
  sheet.addRows(rows);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export function reportPdf(input: {
  clinicName: string;
  from: Date;
  to: Date;
  summary: Record<string, number>;
  rows: { kind: string; date: string; subject: string; owner: string; status: string; detail: string; amount: string }[];
}) {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk as Buffer));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    const font = path.join(process.cwd(), "public/fonts/DejaVuSans.ttf");
    doc.font(font);
    doc.fontSize(16).text("Raport klinik");
    doc.fontSize(10).text(input.clinicName);
    doc.text(`${formatDate(input.from)} – ${formatDate(new Date(input.to.getTime() - 1))}`);
    doc.moveDown();
    doc.text(`Vizita: ${input.summary.visits} · periudha e mëparshme: ${input.summary.previousVisits}`);
    doc.text(`Të ardhura: ${formatMoney(input.summary.revenue)} · e mëparshme: ${formatMoney(input.summary.previousRevenue)}`);
    doc.text(`Takime: ${input.summary.appointments} · anulime: ${input.summary.cancelled}`);
    doc.text(`Vaksina: ${input.summary.vaccines} · detyrime: ${formatMoney(input.summary.unpaid)}`);
    doc.moveDown();
    for (const row of input.rows.slice(0, 40)) {
      doc.text(`${row.date} · ${row.kind} · ${row.subject} · ${row.owner} · ${row.status} · ${row.detail}${row.amount ? ` · ${row.amount} ALL` : ""}`);
    }
    doc.end();
  });
}
