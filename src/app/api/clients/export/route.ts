import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

export async function GET() {
  const auth = await authorize("clients", "EXPORT");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const clients = await prisma.client.findMany({
    where: { clinicId: auth.user.clinicId },
    include: { _count: { select: { patients: true } } },
    orderBy: { fullName: "asc" },
  });
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Pronarët");
  sheet.columns = [
    { header: "Emri", key: "firstName", width: 16 },
    { header: "Mbiemri", key: "lastName", width: 16 },
    { header: "Telefoni", key: "phone", width: 18 },
    { header: "Email", key: "email", width: 24 },
    { header: "Qyteti", key: "city", width: 14 },
    { header: "Kafshë", key: "pets", width: 10 },
  ];
  for (const client of clients) {
    sheet.addRow({
      firstName: client.firstName,
      lastName: client.lastName,
      phone: client.phone,
      email: client.email ?? "",
      city: client.city,
      pets: client._count.patients,
    });
  }
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "EXPORT",
    resource: "clients",
    meta: { count: clients.length },
  });
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=pronaret.xlsx",
    },
  });
}
