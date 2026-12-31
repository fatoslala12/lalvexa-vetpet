import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { buildClinicReport, reportCsv } from "@/lib/clinic-reports";
import { reportPdf, reportWorkbook } from "@/lib/report-files";
import { startOfTiraneYmd } from "@/lib/format";

function parseRange(url: URL) {
  const fromRaw = url.searchParams.get("from");
  const toRaw = url.searchParams.get("to");
  const from = fromRaw && /^\d{4}-\d{2}-\d{2}$/.test(fromRaw) ? startOfTiraneYmd(fromRaw) : new Date(Date.now() - 30 * 86400000);
  const toBase = toRaw && /^\d{4}-\d{2}-\d{2}$/.test(toRaw) ? startOfTiraneYmd(toRaw) : new Date();
  const to = new Date(toBase.getTime() + 24 * 60 * 60 * 1000);
  return { from, to };
}

export async function GET(request: Request) {
  const auth = await authorize("reports", "EXPORT");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "csv";
  const { from, to } = parseRange(url);
  const report = await buildClinicReport(auth.user.clinicId, {
    from,
    to,
    branchId: url.searchParams.get("branchId") || undefined,
    species: url.searchParams.get("species") || undefined,
    vetId: url.searchParams.get("vetId") || undefined,
  });

  if (format === "xlsx") {
    const file = await reportWorkbook(report.rows);
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=raporti.xlsx",
      },
    });
  }
  if (format === "pdf") {
    const clinic = await prisma.clinic.findUnique({ where: { id: auth.user.clinicId } });
    const file = await reportPdf({ clinicName: clinic?.name ?? "Klinika", from, to, summary: report.summary, rows: report.rows });
    return new NextResponse(new Uint8Array(file), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename=raporti.pdf" },
    });
  }
  return new NextResponse(reportCsv(report.rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=raporti.csv" },
  });
}
