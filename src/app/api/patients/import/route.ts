import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { newQrToken, nextPatientCode, splitName } from "@/lib/chart";

const speciesMap: Record<string, "DOG" | "CAT" | "BIRD" | "RABBIT" | "HORSE" | "EXOTIC" | "OTHER"> = {
  qen: "DOG",
  dog: "DOG",
  mace: "CAT",
  cat: "CAT",
  zog: "BIRD",
  lepur: "RABBIT",
  kale: "HORSE",
  kalë: "HORSE",
  ekzotike: "EXOTIC",
};

function cell(value: ExcelJS.CellValue) {
  if (value == null) return "";
  if (typeof value === "object" && "text" in value) return String(value.text ?? "");
  return String(value).trim();
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("patients", "CREATE");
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
    const ownerName = cell(row.getCell(1).value);
    const phone = cell(row.getCell(2).value);
    const animalName = cell(row.getCell(3).value);
    const speciesRaw = cell(row.getCell(4).value).toLowerCase();
    const breed = cell(row.getCell(5).value) || "E papërcaktuar";
    const microchip = cell(row.getCell(6).value);
    if (!ownerName || !phone || !animalName) {
      skipped += 1;
      continue;
    }

    const duplicate = microchip
      ? await prisma.patient.findFirst({ where: { clinicId: auth.user.clinicId, microchip } })
      : await prisma.patient.findFirst({
          where: { clinicId: auth.user.clinicId, name: animalName, client: { phone } },
        });
    if (duplicate) {
      skipped += 1;
      duplicates.push(`${animalName} · ${phone}`);
      continue;
    }

    let client = await prisma.client.findFirst({ where: { clinicId: auth.user.clinicId, phone } });
    if (!client) {
      const names = splitName(ownerName);
      client = await prisma.client.create({
        data: {
          clinicId: auth.user.clinicId,
          fullName: ownerName,
          firstName: names.firstName,
          lastName: names.lastName,
          phone,
          city: "Tiranë",
        },
      });
    }

    await prisma.patient.create({
      data: {
        clinicId: auth.user.clinicId,
        clientId: client.id,
        patientCode: await nextPatientCode(auth.user.clinicId),
        qrToken: newQrToken(),
        name: animalName,
        species: speciesMap[speciesRaw] ?? "OTHER",
        speciesName: speciesMap[speciesRaw] ? null : speciesRaw || null,
        breed,
        sex: "UNKNOWN",
        microchip: microchip || null,
      },
    });
    created += 1;
  }

  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "patients",
    meta: { import: true, created, skipped },
  });

  return NextResponse.json({ created, skipped, duplicates });
}
