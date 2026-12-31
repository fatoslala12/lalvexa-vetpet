import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { invoiceTotal } from "@/lib/queries";
import { writeAudit } from "@/lib/audit";

export async function GET() {
  const auth = await authorize("invoices", "EXPORT");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const invoices = await prisma.invoice.findMany({
    where: { clinicId: auth.user.clinicId },
    include: { client: true, items: true },
    orderBy: { issuedAt: "desc" },
  });

  const rows = [
    "numri,klienti,statusi,data,shuma_all",
    ...invoices.map((invoice) =>
      [
        invoice.number,
        `"${invoice.client.fullName.replaceAll('"', '""')}"`,
        invoice.status,
        invoice.issuedAt.toISOString(),
        invoiceTotal(invoice.items).toFixed(2),
      ].join(","),
    ),
  ];

  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "EXPORT",
    resource: "invoices",
    meta: { count: invoices.length },
  });

  return new NextResponse(rows.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=faturat.csv",
    },
  });
}
