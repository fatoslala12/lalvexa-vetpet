import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

function cell(value: ExcelJS.CellValue) {
  if (value == null) return "";
  if (typeof value === "object" && "text" in value) return String(value.text ?? "");
  return String(value).trim();
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clients", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Ngarko një skedar Excel." }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "Skedari është shumë i madh." }, { status: 400 });

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.worksheets[0];
  if (!sheet) return NextResponse.json({ error: "Skedari nuk ka fletë." }, { status: 400 });

  let created = 0;
  let skipped = 0;
  const duplicates: string[] = [];

  for (let index = 2; index <= sheet.rowCount; index += 1) {
    const row = sheet.getRow(index);
    const firstName = cell(row.getCell(1).value);
    const lastName = cell(row.getCell(2).value);
    const phone = cell(row.getCell(3).value);
    const email = cell(row.getCell(4).value);
    const city = cell(row.getCell(5).value) || "Tiranë";
    const address = cell(row.getCell(6).value);
    if (!firstName || !lastName || !phone) {
      skipped += 1;
      continue;
    }
    const duplicate = await prisma.client.findFirst({ where: { clinicId: auth.user.clinicId, phone } });
    if (duplicate) {
      skipped += 1;
      duplicates.push(phone);
      continue;
    }
    await prisma.client.create({
      data: {
        clinicId: auth.user.clinicId,
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`,
        phone,
        email: email || null,
        city,
        address: address || null,
      },
    });
    created += 1;
  }

  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clients",
    meta: { import: true, created, skipped },
  });
  return NextResponse.json({ created, skipped, duplicates });
}
