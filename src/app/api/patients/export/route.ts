import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

export async function GET() {
  const auth = await authorize("patients", "EXPORT");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const patients = await prisma.patient.findMany({
    where: { clinicId: auth.user.clinicId },
    include: { client: true },
    orderBy: { name: "asc" },
  });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Kafshët");
  sheet.columns = [
    { header: "ID", key: "code", width: 22 },
    { header: "Emri", key: "name", width: 18 },
    { header: "Lloji", key: "species", width: 14 },
    { header: "Raca", key: "breed", width: 18 },
    { header: "Mikroçipi", key: "microchip", width: 18 },
    { header: "Pronari", key: "owner", width: 24 },
    { header: "Telefoni", key: "phone", width: 18 },
  ];
  for (const patient of patients) {
    sheet.addRow({
      code: patient.patientCode,
      name: patient.name,
      species: patient.speciesName ?? patient.species,
      breed: patient.breed,
      microchip: patient.microchip ?? "",
      owner: patient.client.fullName,
      phone: patient.client.phone,
    });
  }

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "EXPORT",
    resource: "patients",
    meta: { count: patients.length },
  });
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=kafshet.xlsx",
    },
  });
}
