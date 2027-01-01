import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { PrismaClient, type Species, type Sex } from "../src/generated/prisma/client";

const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 8) {
  throw new Error("DEMO_PASSWORD duhet të jetë i vendosur dhe të ketë të paktën 8 karaktere.");
}
const demoPassword = password;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

function atTirane(daysFromToday: number, hour: number, minute = 0) {
  const now = new Date();
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Tirane",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const base = new Date(`${ymd}T00:00:00+01:00`);
  const shifted = new Date(base.getTime() + daysFromToday * 24 * 60 * 60 * 1000);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Tirane",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted);
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  for (const offset of ["+01:00", "+02:00"]) {
    const candidate = new Date(`${day}T${hh}:${mm}:00${offset}`);
    const checkHour = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Tirane",
      hour: "2-digit",
      hour12: false,
    }).format(candidate);
    const checkDay = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Tirane",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(candidate);
    if (checkDay === day && checkHour === hh) return candidate;
  }
  return new Date(`${day}T${hh}:${mm}:00+01:00`);
}

async function main() {
  await prisma.aiDraft.deleteMany();
  await prisma.taskEvent.deleteMany();
  await prisma.taskComment.deleteMany();
  await prisma.staffTask.deleteMany();
  await prisma.medicalRecordVersion.deleteMany();
  await prisma.medicalRecord.deleteMany();
  await prisma.weightEntry.deleteMany();
  await prisma.clinicalDocument.deleteMany();
  await prisma.labResult.deleteMany();
  await prisma.labOrder.deleteMany();
  await prisma.labRange.deleteMany();
  await prisma.labTest.deleteMany();
  await prisma.imagingStudy.deleteMany();
  await prisma.medAdministration.deleteMany();
  await prisma.hospitalPlan.deleteMany();
  await prisma.hospitalTask.deleteMany();
  await prisma.hospitalization.deleteMany();
  await prisma.cage.deleteMany();
  await prisma.surgeryMember.deleteMany();
  await prisma.surgery.deleteMany();
  await prisma.consent.deleteMany();
  await prisma.clinicSpecies.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.loginChallenge.deleteMany();
  await prisma.passwordReset.deleteMany();
  await prisma.permissionGrant.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.refund.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.cashSession.deleteMany();
  await prisma.estimateLine.deleteMany();
  await prisma.estimate.deleteMany();
  await prisma.servicePackageLine.deleteMany();
  await prisma.servicePackage.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.visitCharge.deleteMany();
  await prisma.posSaleLine.deleteMany();
  await prisma.posSale.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.deliveryLog.deleteMany();
  await prisma.pushSubscription.deleteMany();
  await prisma.ownerMessage.deleteMany();
  await prisma.appointmentChange.deleteMany();
  await prisma.bookingRequest.deleteMany();
  await prisma.ownerInvite.deleteMany();
  await prisma.prescriptionItem.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.vaccination.deleteMany();
  await prisma.vaccinePlanItem.deleteMany();
  await prisma.vaccineProtocolDose.deleteMany();
  await prisma.vaccineProtocol.deleteMany();
  await prisma.preventiveCare.deleteMany();
  await prisma.visitAddendum.deleteMany();
  await prisma.stockCountLine.deleteMany();
  await prisma.stockCount.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.purchaseOrderLine.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.stockLot.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.waitlistEntry.deleteMany();
  await prisma.vetAbsence.deleteMany();
  await prisma.vetHours.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.client.deleteMany();
  await prisma.documentTemplate.deleteMany();
  await prisma.clinicService.deleteMany();
  await prisma.room.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.clinic.deleteMany();

  const passwordHash = await bcrypt.hash(demoPassword, 12);

  const luna = await prisma.clinic.create({
    data: {
      name: "Klinika Veterinare Luna",
      slug: "luna",
      nipt: "L12345678A",
      city: "Tiranë",
      address: "Rruga e Kavajës 128",
      phone: "+355 4 222 1188",
      email: "kontakt@luna.vet",
      workingHours: { text: "Hën–Sht 08:00–20:00" },
      waitingRoomToken: "sala_luna_pritje",
      petShopEnabled: true,
    },
  });

  const drin = await prisma.clinic.create({
    data: {
      name: "Klinika Veterinare Drin",
      slug: "drin",
      nipt: "L87654321B",
      city: "Shkodër",
      address: "Rruga Kolë Idromeno 14",
      phone: "+355 22 400 210",
      email: "info@drin.vet",
      waitingRoomToken: "sala_drin_pritje",
      workingHours: { text: "Hën–Pre 09:00–18:00" },
      bookingAutoConfirm: true,
    },
  });

  await prisma.user.create({
    data: {
      email: "admin@lalvexa.al",
      passwordHash,
      fullName: "Administrator LalVexa",
      role: "SUPER_ADMIN",
    },
  });

  const [owner, vet, nurse, reception] = await Promise.all([
    prisma.user.create({
      data: {
        clinicId: luna.id,
        email: "elira.hoxha@luna.vet",
        passwordHash,
        fullName: "Dr. Elira Hoxha",
        role: "CLINIC_ADMIN",
        phone: "+355 69 210 4411",
      },
    }),
    prisma.user.create({
      data: {
        clinicId: luna.id,
        email: "arben.kola@luna.vet",
        passwordHash,
        fullName: "Dr. Arben Kola",
        role: "VET",
        phone: "+355 69 330 2280",
      },
    }),
    prisma.user.create({
      data: {
        clinicId: luna.id,
        email: "mira.shehu@luna.vet",
        passwordHash,
        fullName: "Mira Shehu",
        role: "VET_ASSISTANT",
      },
    }),
    prisma.user.create({
      data: {
        clinicId: luna.id,
        email: "tea.dervishi@luna.vet",
        passwordHash,
        fullName: "Tea Dervishi",
        role: "RECEPTION",
      },
    }),
  ]);

  const drinVet = await prisma.user.create({
    data: {
      clinicId: drin.id,
      email: "bledar.shala@drin.vet",
      passwordHash,
      fullName: "Dr. Bledar Shala",
      role: "VET",
    },
  });

  const clientsSeed = [
    ["Ana Leka", "+355 69 401 2201", "Tiranë"],
    ["Gentian Meta", "+355 68 220 1190", "Tiranë"],
    ["Besa Krasniqi", "+355 69 555 0182", "Durrës"],
    ["Ilir Duka", "+355 67 300 7744", "Tiranë"],
    ["Mimoza Pasha", "+355 69 812 4400", "Kamëz"],
    ["Erion Brahimi", "+355 68 901 3321", "Tiranë"],
    ["Sara Gjoni", "+355 69 118 2765", "Tiranë"],
    ["Dritan Hysa", "+355 69 640 1908", "Vorë"],
  ] as const;

  const clients = [];
  for (const [fullName, phone, city] of clientsSeed) {
    clients.push(
      await prisma.client.create({
        data: {
          clinicId: luna.id,
          fullName,
          firstName: fullName.split(" ")[0],
          lastName: fullName.split(" ").slice(1).join(" "),
          phone,
          city,
          email: `${fullName.toLowerCase().replaceAll(" ", ".")}@klientet.luna.vet`,
          address: `${city}, Shqipëri`,
        },
      }),
    );
  }

  const patientsSeed: Array<{
    client: number;
    name: string;
    species: Species;
    breed: string;
    sex: Sex;
    hue: number;
    status?: "ACTIVE" | "HOSPITALIZED";
    allergies?: string;
    weight: number;
  }> = [
    { client: 0, name: "Luna", species: "DOG", breed: "Golden Retriever", sex: "FEMALE", hue: 36, weight: 24.2 },
    { client: 0, name: "Mici", species: "CAT", breed: "European Shorthair", sex: "MALE", hue: 210, weight: 4.1, allergies: "Pulë" },
    { client: 1, name: "Aron", species: "DOG", breed: "Labrador", sex: "MALE", hue: 28, weight: 31.5 },
    { client: 1, name: "Pika", species: "RABBIT", breed: "Holland Lop", sex: "FEMALE", hue: 18, weight: 1.8 },
    { client: 2, name: "Nala", species: "CAT", breed: "Maine Coon", sex: "FEMALE", hue: 160, weight: 5.6 },
    { client: 3, name: "Reksi", species: "DOG", breed: "Gjerman Shepherd", sex: "MALE", hue: 22, weight: 34.0, status: "HOSPITALIZED" },
    { client: 3, name: "Zogu", species: "BIRD", breed: "Papagall", sex: "UNKNOWN", hue: 140, weight: 0.4 },
    { client: 4, name: "Bora", species: "DOG", breed: "Samoyed", sex: "FEMALE", hue: 200, weight: 19.4 },
    { client: 5, name: "Tigro", species: "CAT", breed: "Bengal", sex: "MALE", hue: 32, weight: 4.8 },
    { client: 6, name: "Klea", species: "DOG", breed: "Beagle", sex: "FEMALE", hue: 14, weight: 11.2 },
    { client: 7, name: "Oski", species: "DOG", breed: "Përzier", sex: "MALE", hue: 48, weight: 16.7 },
    { client: 2, name: "Hana", species: "CAT", breed: "Persian", sex: "FEMALE", hue: 280, weight: 3.9 },
    { client: 4, name: "Ylli", species: "HORSE", breed: "Arabian", sex: "MALE", hue: 30, weight: 420 },
    { client: 5, name: "Kivi", species: "EXOTIC", breed: "Iguana", sex: "UNKNOWN", hue: 120, weight: 1.4 },
  ];

  const patients = [];
  for (const item of patientsSeed) {
    patients.push(
      await prisma.patient.create({
        data: {
          clinicId: luna.id,
          clientId: clients[item.client].id,
          patientCode: `VP-${String(patients.length + 1).padStart(6, "0")}`,
          qrToken: `qr_luna_${item.name.toLowerCase()}_${patients.length + 1}`,
          primaryVetId: vet.id,
          sterilization: item.species === "DOG" ? "STERILIZED" : "UNKNOWN",
          passportNumber: item.species === "DOG" ? `AL-P-${1000 + item.hue}` : null,
          chronicConditions: item.allergies ? "Alergji ushqimore" : null,
          name: item.name,
          species: item.species,
          breed: item.breed,
          sex: item.sex,
          weightKg: item.weight,
          status: item.status ?? "ACTIVE",
          allergies: item.allergies,
          portraitHue: item.hue,
          color: item.species === "DOG" ? "E artë" : item.species === "CAT" ? "Gri" : "Natyrale",
          birthDate: atTirane(-400 - item.hue, 10),
          microchip: `99100${String(100000 + item.hue).slice(0, 6)}`,
          notes: "Të dhëna demonstrimi fiktive.",
        },
      }),
    );
  }

  const drinClient = await prisma.client.create({
    data: {
      clinicId: drin.id,
      fullName: "Luan Marku",
      firstName: "Luan",
      lastName: "Marku",
      phone: "+355 69 700 1100",
      city: "Shkodër",
    },
  });
  const drinPatient = await prisma.patient.create({
    data: {
      clinicId: drin.id,
      clientId: drinClient.id,
      patientCode: "VP-DRIN-0001",
      qrToken: "qr_drin_drini",
      primaryVetId: drinVet.id,
      name: "Drini",
      species: "DOG",
      breed: "Kangal",
      sex: "MALE",
      portraitHue: 24,
      weightKg: 42,
    },
  });

  const lunaBranch = await prisma.branch.create({
    data: { clinicId: luna.id, name: "Dega Kavaja", address: "Rruga e Kavajës 128", phone: luna.phone },
  });
  const blloku = await prisma.branch.create({
    data: { clinicId: luna.id, name: "Dega Blloku", address: "Rruga Ismail Qemali 12", phone: "+355 4 222 1190" },
  });
  const drinBranch = await prisma.branch.create({
    data: { clinicId: drin.id, name: "Dega Shkodër", address: drin.address, phone: drin.phone },
  });
  const room1 = await prisma.room.create({ data: { clinicId: luna.id, branchId: lunaBranch.id, name: "Dhoma 1", kind: "Kabinet" } });
  const room2 = await prisma.room.create({ data: { clinicId: luna.id, branchId: lunaBranch.id, name: "Dhoma 2", kind: "Kabinet" } });
  const room3 = await prisma.room.create({ data: { clinicId: luna.id, branchId: lunaBranch.id, name: "Dhoma 3", kind: "Kabinet" } });
  const station = await prisma.room.create({ data: { clinicId: luna.id, branchId: lunaBranch.id, name: "Stacionari", kind: "Stacionar", capacity: 6 } });
  await prisma.room.create({ data: { clinicId: luna.id, branchId: blloku.id, name: "Kabineti Blloku", kind: "Kabinet" } });
  await prisma.room.create({ data: { clinicId: drin.id, branchId: drinBranch.id, name: "Kabineti 1", kind: "Kabinet" } });
  const kontroll = await prisma.clinicService.create({ data: { clinicId: luna.id, name: "Kontroll klinik", priceAll: 2500, durationMin: 30 } });
  const vaksine = await prisma.clinicService.create({ data: { clinicId: luna.id, name: "Vaksinë", priceAll: 1800, durationMin: 20 } });
  await prisma.clinicService.create({ data: { clinicId: drin.id, name: "Kontroll klinik", priceAll: 2200, durationMin: 30 } });

  const roomsByName: Record<string, { id: string; branchId: string | null }> = {
    "Dhoma 1": room1,
    "Dhoma 2": room2,
    "Dhoma 3": room3,
    Stacionari: station,
  };

  for (const vetUser of [vet, owner]) {
    for (const weekday of [1, 2, 3, 4, 5, 6]) {
      await prisma.vetHours.create({
        data: { clinicId: luna.id, userId: vetUser.id, branchId: lunaBranch.id, weekday, startMin: 8 * 60, endMin: 20 * 60 },
      });
    }
  }

  const todaySlots = [
    [8, 30, 0, "Kontroll rutinë", "Dhoma 1", "COMPLETED"],
    [9, 15, 2, "Vaksinë kundër tërbimit", "Dhoma 2", "COMPLETED"],
    [10, 0, 5, "Monitorim pas operacionit", "Stacionari", "IN_PROGRESS"],
    [11, 0, 4, "Kontroll dermatologjik", "Dhoma 1", "WAITING"],
    [12, 30, 8, "Pastrim dentar", "Dhoma 3", "CONFIRMED"],
    [14, 0, 9, "Vaksinë vjetore", "Dhoma 2", "SCHEDULED"],
    [15, 30, 10, "Çalim i këmbës së pasme", "Dhoma 1", "CHECKED_IN"],
    [16, 15, 1, "Kontroll alergjie", "Dhoma 2", "SCHEDULED"],
  ] as const;

  for (const [hour, minute, patientIndex, reason, room, status] of todaySlots) {
    const startsAt = atTirane(0, hour, minute);
    const duration = reason.toLowerCase().includes("vaksin") ? 20 : 30;
    const linked = roomsByName[room];
    const arrived = status === "CHECKED_IN" || status === "WAITING" || status === "IN_PROGRESS";
    const appointment = await prisma.appointment.create({
      data: {
        clinicId: luna.id,
        patientId: patients[patientIndex].id,
        vetId: hour < 12 ? vet.id : owner.id,
        serviceId: reason.toLowerCase().includes("vaksin") ? vaksine.id : kontroll.id,
        branchId: linked.branchId,
        roomId: linked.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + duration * 60 * 1000),
        reason,
        room,
        status,
        priority: status === "WAITING" ? 2 : 0,
        arrivedAt: arrived ? startsAt : null,
        confirmedAt: status === "CONFIRMED" || arrived ? startsAt : null,
      },
    });
    if (status === "COMPLETED") {
      await prisma.visit.create({
        data: {
          clinicId: luna.id,
          patientId: patients[patientIndex].id,
          appointmentId: appointment.id,
          vetId: vet.id,
          visitedAt: startsAt,
          complaint: reason,
          diagnosis: "Gjendje e qëndrueshme",
          treatment: "Këshillim dhe terapi mbështetëse",
          weightKg: patients[patientIndex].weightKg,
          status: "FINALIZED",
          finalizedAt: startsAt,
        },
      });
    }
  }

  for (let day = 1; day <= 13; day += 1) {
    const patient = patients[day % patients.length];
    const startsAt = atTirane(-day, 10 + (day % 4), 0);
    await prisma.visit.create({
      data: {
        clinicId: luna.id,
        patientId: patient.id,
        vetId: day % 2 === 0 ? vet.id : owner.id,
        visitedAt: startsAt,
        complaint: "Kontroll periodik",
        diagnosis: "Pa gjetje akute",
        treatment: "Ndjekje rutinë",
        weightKg: patient.weightKg,
        status: "FINALIZED",
        finalizedAt: startsAt,
      },
    });
    await prisma.appointment.create({
      data: {
        clinicId: luna.id,
        patientId: patient.id,
        vetId: vet.id,
        startsAt: atTirane(day % 5 === 0 ? 2 : -day, day === 10 ? 10 : 9, 0),
        endsAt: atTirane(day % 5 === 0 ? 2 : -day, day === 10 ? 10 : 9, 30),
        reason: day % 2 === 0 ? "Vaksinë përforcuese" : "Kontroll",
        status: day % 5 === 0 ? "SCHEDULED" : "COMPLETED",
        room: "Dhoma 1",
        roomId: room1.id,
        branchId: lunaBranch.id,
        serviceId: day % 2 === 0 ? vaksine.id : kontroll.id,
      },
    });
  }

  await prisma.appointment.create({
    data: {
      clinicId: luna.id,
      patientId: patients[12].id,
      vetId: vet.id,
      startsAt: atTirane(-1, 17, 0),
      endsAt: atTirane(-1, 17, 30),
      reason: "Kontroll i humbur",
      status: "NO_SHOW",
      room: "Dhoma 2",
      roomId: room2.id,
      branchId: lunaBranch.id,
    },
  });

  await prisma.vetAbsence.create({
    data: {
      clinicId: luna.id,
      userId: vet.id,
      startsAt: atTirane(4, 8),
      endsAt: atTirane(4, 20),
      kind: "PUSHIM",
      reason: "Pushim i planifikuar",
    },
  });
  await prisma.waitlistEntry.createMany({
    data: [
      { clinicId: luna.id, patientId: patients[3].id, vetId: vet.id, serviceId: kontroll.id, priority: 3, notes: "Kërkon orar të mëngjesit" },
      { clinicId: luna.id, patientId: patients[11].id, serviceId: vaksine.id, priority: 1, notes: "Pret anulim" },
    ],
  });

  const invoiceRows = [
    { client: 0, patient: 0, days: 0, status: "PAID" as const, items: [["Kontroll klinik", 1, 2500], ["Vaksinë", 1, 1800]] },
    { client: 1, patient: 2, days: 0, status: "PAID" as const, items: [["Vaksinë kundër tërbimit", 1, 1800]] },
    { client: 3, patient: 5, days: -1, status: "ISSUED" as const, items: [["Shtrim ditor", 2, 4500], ["Analiza gjaku", 1, 3200]] },
    { client: 2, patient: 4, days: -2, status: "PAID" as const, items: [["Dermatologji", 1, 3500]] },
    { client: 4, patient: 7, days: -3, status: "OVERDUE" as const, items: [["Radiografi", 1, 4000]] },
    { client: 5, patient: 8, days: -4, status: "PAID" as const, items: [["Kontroll", 1, 2500], ["Antiparazitar", 1, 1200]] },
    { client: 6, patient: 9, days: -6, status: "PAID" as const, items: [["Vaksinë vjetore", 1, 1800]] },
    { client: 7, patient: 10, days: -8, status: "PAID" as const, items: [["Kontroll ortopedik", 1, 3000]] },
  ];

  let seq = 1;
  for (const row of invoiceRows) {
    const issuedAt = atTirane(row.days, 17, 0);
    await prisma.invoice.create({
      data: {
        clinicId: luna.id,
        clientId: clients[row.client].id,
        patientId: patients[row.patient].id,
        number: `VL-2026-${String(seq).padStart(4, "0")}`,
        status: row.status,
        issuedAt,
        dueAt: atTirane(row.days + 7, 17, 0),
        paidAt: row.status === "PAID" ? issuedAt : null,
        paidAmount: row.status === "PAID" ? row.items.reduce((sum, item) => sum + Number(item[1]) * Number(item[2]), 0) : 0,
        fiscalState: "NOT_FISCALIZED",
        items: {
          create: row.items.map(([description, quantity, unitPrice]) => ({
            description: String(description),
            quantity: Number(quantity),
            unitPrice: Number(unitPrice),
          })),
        },
      },
    });
    seq += 1;
  }

  await prisma.servicePackage.create({
    data: {
      clinicId: luna.id,
      name: "Paketa kontrolli vjetor",
      kind: "ANNUAL_CHECK",
      priceAll: 4000,
      lines: { create: [{ serviceId: kontroll.id }] },
    },
  });
  await prisma.servicePackage.create({
    data: {
      clinicId: luna.id,
      name: "Paketa vaksinimi",
      kind: "VACCINATION",
      priceAll: 1800,
      lines: { create: [{ serviceId: vaksine.id }] },
    },
  });
  await prisma.servicePackage.create({
    data: {
      clinicId: luna.id,
      name: "Paketa kujdesi periodik",
      kind: "PERIODIC",
      priceAll: 3200,
      lines: { create: [{ serviceId: kontroll.id }, { serviceId: vaksine.id }] },
    },
  });

  await prisma.appointment.create({
    data: {
      clinicId: drin.id,
      patientId: drinPatient.id,
      vetId: drinVet.id,
      startsAt: atTirane(0, 11, 0),
      endsAt: atTirane(0, 11, 30),
      reason: "Kontroll i brendshëm Drin",
      status: "SCHEDULED",
      branchId: drinBranch.id,
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        clinicId: luna.id,
        title: "Pacient i shtruar",
        body: "Reksi është në stacionar dhe pret vizitën e radhës.",
        href: "/hospitalizimi",
        priority: "HIGH",
        category: "Klinike",
      },
      {
        clinicId: luna.id,
        userId: reception.id,
        title: "Faturë e vonuar",
        body: "Fatura e Mimoza Pashës ka kaluar afatin.",
        href: "/faturat",
        priority: "URGENT",
        category: "Financa",
      },
      {
        clinicId: luna.id,
        title: "Vaksina të javës",
        body: "Ka takime vaksinimi të planifikuara në 14 ditët e ardhshme.",
        href: "/vaksinat",
        priority: "NORMAL",
        category: "Takime",
      },
      {
        clinicId: luna.id,
        userId: nurse.id,
        title: "Stoku i materialeve",
        body: "Kontrollo materialet e dhomës 2 para turnit të pasdites.",
        href: "/farmacia",
        priority: "HIGH",
        category: "Magazinë",
      },
    ],
  });

  await prisma.staffTask.create({
    data: {
      clinicId: luna.id,
      title: "Kontrollo raportin e Reksit",
      description: "Veterineri duhet të rishikojë shënimet para daljes.",
      priority: "HIGH",
      dueAt: atTirane(0, 16, 0),
      assigneeId: vet.id,
      createdById: owner.id,
      events: { create: { actorId: owner.id, action: "CREATE", detail: "Detyra u krijua." } },
    },
  });
  await prisma.staffTask.create({
    data: {
      clinicId: luna.id,
      title: "Përgatit barnat e turnit",
      description: "Detyrë ekipi për farmacinë dhe recepsionin.",
      status: "IN_PROGRESS",
      priority: "NORMAL",
      team: true,
      createdById: owner.id,
      comments: { create: { authorId: nurse.id, body: "Loti i parë është kontrolluar." } },
      events: {
        create: [
          { actorId: owner.id, action: "CREATE", detail: "Detyra u krijua." },
          { actorId: nurse.id, action: "STATUS", detail: "TODO → IN_PROGRESS" },
        ],
      },
    },
  });

  await prisma.user.createMany({
    data: [
      { clinicId: luna.id, email: "drejtues.luna@luna.vet", passwordHash, fullName: "Arta Leka", role: "CLINIC_DIRECTOR" },
      { clinicId: luna.id, email: "lab.luna@luna.vet", passwordHash, fullName: "Gent Lab", role: "LAB_TECH" },
      { clinicId: luna.id, email: "farmaci.luna@luna.vet", passwordHash, fullName: "Besa Farmaci", role: "PHARMACIST" },
      { clinicId: luna.id, email: "finance.luna@luna.vet", passwordHash, fullName: "Ilir Financa", role: "FINANCE" },
      { clinicId: drin.id, email: "admin.drin@drin.vet", passwordHash, fullName: "Mira Drin", role: "CLINIC_ADMIN" },
      {
        clinicId: luna.id,
        clientId: clients[0].id,
        email: "ana.leka@luna.vet",
        passwordHash,
        fullName: "Ana Leka",
        role: "PET_OWNER",
      },
    ],
  });

  const financeUser = await prisma.user.findFirst({ where: { email: "finance.luna@luna.vet" } });
  const paidInvoices = await prisma.invoice.findMany({ where: { clinicId: luna.id, status: "PAID" }, orderBy: { issuedAt: "asc" } });
  if (financeUser) {
    const cash = await prisma.cashSession.create({
      data: {
        clinicId: luna.id,
        branchId: lunaBranch.id,
        openedById: financeUser.id,
        openingFloat: 10000,
        note: "Arka e ditës",
      },
    });
    let paymentSeq = 1;
    for (const invoice of paidInvoices) {
      await prisma.payment.create({
        data: {
          clinicId: luna.id,
          invoiceId: invoice.id,
          actorId: financeUser.id,
          cashSessionId: cash.id,
          number: `MP-2026-${String(paymentSeq).padStart(4, "0")}`,
          method: paymentSeq % 2 === 0 ? "CARD" : "CASH",
          amount: invoice.paidAmount,
          paidAt: invoice.paidAt ?? invoice.issuedAt,
        },
      });
      paymentSeq += 1;
    }
    await prisma.expense.create({
      data: {
        clinicId: luna.id,
        actorId: financeUser.id,
        category: "Materiale",
        description: "Furnizim dezinfektues",
        amount: 4500,
        method: "TRANSFER",
        notes: "Shpenzim demonstrues",
      },
    });
    await prisma.estimate.create({
      data: {
        clinicId: luna.id,
        clientId: clients[0].id,
        patientId: patients[0].id,
        createdById: financeUser.id,
        number: "PV-2026-0001",
        status: "SENT",
        notes: "Preventiv për kontroll dhe vaksinë",
        validUntil: atTirane(14, 12),
        lines: {
          create: [
            { serviceId: kontroll.id, description: "Kontroll klinik", quantity: 1, unitPrice: 2500, taxRate: 0 },
            { serviceId: vaksine.id, description: "Vaksinë", quantity: 1, unitPrice: 1800, taxRate: 0 },
          ],
        },
      },
    });
  }

  await prisma.documentTemplate.createMany({
    data: [
      { clinicId: luna.id, name: "Fletë vizite", kind: "clinical", body: "LalVexa VetPet · Fletë vizite" },
      { clinicId: luna.id, name: "Faturë", kind: "invoice", body: "LalVexa VetPet · Faturë" },
      { clinicId: drin.id, name: "Fletë vizite", kind: "clinical", body: "LalVexa VetPet · Fletë vizite" },
    ],
  });
  await prisma.subscription.createMany({
    data: [
      { clinicId: luna.id, plan: "Klinikë", status: "ACTIVE", seats: 12 },
      { clinicId: drin.id, plan: "Klinikë", status: "TRIAL", seats: 6 },
    ],
  });

  await prisma.clinicSpecies.createMany({
    data: [
      { clinicId: luna.id, code: "DOG", name: "Qen" },
      { clinicId: luna.id, code: "CAT", name: "Mace" },
      { clinicId: luna.id, code: "RABBIT", name: "Lepur" },
      { clinicId: luna.id, code: "BIRD", name: "Zog" },
      { clinicId: luna.id, code: "HORSE", name: "Kalë" },
      { clinicId: luna.id, code: "EXOTIC", name: "Kafshë ekzotike" },
      { clinicId: luna.id, code: "OTHER", name: "Tjetër" },
      { clinicId: drin.id, code: "DOG", name: "Qen" },
      { clinicId: drin.id, code: "CAT", name: "Mace" },
    ],
  });

  await prisma.weightEntry.createMany({
    data: patients
      .filter((patient) => patient.weightKg)
      .map((patient) => ({
        clinicId: luna.id,
        patientId: patient.id,
        authorId: vet.id,
        weightKg: patient.weightKg!,
        measuredAt: atTirane(-2, 9),
      })),
  });

  const lunaPet = patients[0];
  await prisma.medicalRecord.create({
    data: {
      clinicId: luna.id,
      patientId: lunaPet.id,
      authorId: vet.id,
      kind: "VACCINE",
      title: "Vaksinim periodik",
      body: "Vaksinë vjetore e kryer pa reagime.",
      occurredAt: atTirane(-16, 11),
      versions: { create: { version: 1, authorId: vet.id, snapshot: { title: "Vaksinim periodik" } } },
    },
  });
  for (const item of [
    { kind: "TREATMENT" as const, title: "Terapi mbështetëse", body: "Trajtim me vitamina dhe kontroll hidratimi.", days: -10 },
    { kind: "PRESCRIPTION" as const, title: "Recetë antiparazitare", body: "Trajtim mujor sipas peshës.", days: -10 },
    { kind: "LAB" as const, title: "Analizë gjaku", body: "Vlerat brenda normës.", days: -9 },
  ]) {
    await prisma.medicalRecord.create({
      data: {
        clinicId: luna.id,
        patientId: lunaPet.id,
        authorId: vet.id,
        kind: item.kind,
        title: item.title,
        body: item.body,
        occurredAt: atTirane(item.days, 12),
        versions: { create: { version: 1, authorId: vet.id, snapshot: { title: item.title, body: item.body, kind: item.kind } } },
      },
    });
  }
  await prisma.consent.create({
    data: { clinicId: luna.id, clientId: clients[0].id, kind: "Trajtim dhe komunikim", granted: true },
  });
  await prisma.client.update({
    where: { id: clients[0].id },
    data: {
      firstName: "Ana",
      lastName: "Leka",
      altContactName: "Bledi Leka",
      altContactPhone: "+355 69 401 2202",
      preferSms: true,
    },
  });

  const protocol = await prisma.vaccineProtocol.create({
    data: {
      clinicId: luna.id,
      name: "Skema bazë e qenit",
      species: "DOG",
      approvedAt: new Date(),
      approvedById: vet.id,
      doses: {
        create: [
          { vaccineType: "Polivalente", sequence: 1, ageWeeks: 8 },
          { vaccineType: "Polivalente rapel", sequence: 2, intervalDays: 21 },
        ],
      },
    },
  });
  await prisma.user.updateMany({ where: { email: "farmaci.luna@luna.vet" }, data: { branchId: lunaBranch.id } });
  const supplier = await prisma.supplier.create({ data: { clinicId: luna.id, name: "VetFarm Albania", phone: "+355 4 222 9090" } });
  const medicine = await prisma.inventoryItem.create({
    data: {
      clinicId: luna.id, supplierId: supplier.id, sku: "MED-ANT-01", barcode: "2001001001001", name: "Antiparazitar i jashtëm",
      category: "MEDICINE", unit: "pipetë", quantity: 24, purchasePrice: 1100, priceAll: 1800, taxRate: 20, minStock: 8,
    },
  });
  const bandage = await prisma.inventoryItem.create({
    data: {
      clinicId: luna.id, supplierId: supplier.id, sku: "MAT-FAS-01", barcode: "2001001001002", name: "Fashë sterile",
      category: "MEDICAL_SUPPLY", unit: "copë", quantity: 6, purchasePrice: 120, priceAll: 250, taxRate: 20, minStock: 10,
    },
  });
  const food = await prisma.inventoryItem.create({
    data: {
      clinicId: luna.id, supplierId: supplier.id, sku: "USH-QEN-01", barcode: "2001001001003", name: "Ushqim për qen adult",
      category: "PET_FOOD", unit: "thes", quantity: 12, purchasePrice: 3200, priceAll: 4500, taxRate: 20, minStock: 4, petShop: true,
    },
  });
  const vaccine = await prisma.inventoryItem.create({
    data: {
      clinicId: luna.id, supplierId: supplier.id, sku: "VAK-TER-01", barcode: "2001001001004", name: "Vaksinë tërbimi",
      category: "VACCINE", unit: "dozë", quantity: 9, purchasePrice: 700, priceAll: 1500, taxRate: 0, minStock: 3,
    },
  });
  await prisma.stockLot.createMany({
    data: [
      { clinicId: luna.id, itemId: medicine.id, branchId: lunaBranch.id, lotNumber: "ANT-2401", expiresAt: atTirane(20, 12), quantity: 10 },
      { clinicId: luna.id, itemId: medicine.id, branchId: lunaBranch.id, lotNumber: "ANT-2408", expiresAt: atTirane(80, 12), quantity: 14 },
      { clinicId: luna.id, itemId: bandage.id, branchId: lunaBranch.id, lotNumber: "FAS-01", quantity: 6 },
      { clinicId: luna.id, itemId: food.id, branchId: lunaBranch.id, lotNumber: "USH-01", expiresAt: atTirane(50, 12), quantity: 12 },
      { clinicId: luna.id, itemId: vaccine.id, branchId: lunaBranch.id, lotNumber: "TER-SKAD", expiresAt: atTirane(-2, 12), quantity: 4 },
      { clinicId: luna.id, itemId: vaccine.id, branchId: lunaBranch.id, lotNumber: "TER-RI", expiresAt: atTirane(120, 12), quantity: 5 },
    ],
  });
  const pharmacist = await prisma.user.findFirst({ where: { email: "farmaci.luna@luna.vet" } });
  const openingLots = await prisma.stockLot.findMany({ where: { clinicId: luna.id } });
  if (pharmacist) {
    await prisma.stockMovement.createMany({
      data: openingLots.map((lot) => ({
        clinicId: luna.id,
        itemId: lot.itemId,
        lotId: lot.id,
        branchId: lot.branchId,
        actorId: pharmacist.id,
        kind: "IN" as const,
        quantity: lot.quantity,
        reason: "Stoku fillestar i demonstrimit",
      })),
    });
  }
  await prisma.vaccination.create({
    data: {
      clinicId: luna.id,
      patientId: patients[0].id,
      vetId: vet.id,
      vaccineType: "Tërbim",
      manufacturer: "Nobivac",
      lotNumber: "RB-4412",
      administeredAt: atTirane(-40, 11),
      nextDoseAt: atTirane(325, 11),
      expiresAt: atTirane(200, 11),
      notes: "Certifikatë e ruajtur në kartelë",
    },
  });
  await prisma.vaccinePlanItem.createMany({
    data: [
      { clinicId: luna.id, patientId: patients[1].id, protocolId: protocol.id, vaccineType: "Polivalente", dueAt: atTirane(-4, 10), status: "APPROVED", approvedAt: atTirane(-20, 10) },
      { clinicId: luna.id, patientId: patients[2].id, protocolId: protocol.id, vaccineType: "Polivalente", dueAt: atTirane(12, 10), status: "APPROVED", approvedAt: atTirane(-2, 10) },
      { clinicId: luna.id, patientId: patients[3].id, protocolId: protocol.id, vaccineType: "Tërbim", dueAt: atTirane(50, 10), status: "APPROVED", approvedAt: atTirane(-1, 10) },
      { clinicId: luna.id, patientId: patients[0].id, protocolId: protocol.id, vaccineType: "Polivalente rapel", dueAt: atTirane(18, 10), status: "PROPOSED" },
    ],
  });
  await prisma.preventiveCare.createMany({
    data: [
      { clinicId: luna.id, patientId: patients[0].id, vetId: vet.id, kind: "DEWORMING", product: "Drontal", dose: "1 tabletë, e vendosur nga veterineri", givenAt: atTirane(-15, 9), nextDueAt: atTirane(75, 9) },
      { clinicId: luna.id, patientId: patients[1].id, vetId: vet.id, kind: "ANTIPARASITIC", product: "Antiparazitar i jashtëm", dose: "1 pipetë, e vendosur nga veterineri", givenAt: atTirane(-8, 9), nextDueAt: atTirane(22, 9) },
      { clinicId: luna.id, patientId: patients[2].id, vetId: vet.id, kind: "PERIODIC", product: "Kontroll vjetor", dose: "Pa medikament", givenAt: atTirane(-30, 9), nextDueAt: atTirane(335, 9) },
    ],
  });
  await prisma.visit.create({
    data: {
      clinicId: luna.id,
      patientId: patients[0].id,
      vetId: vet.id,
      visitedAt: new Date(),
      visitType: "Konsultë",
      complaint: "Kontroll pas vaksinimit",
      diagnosis: "",
      treatment: "",
      status: "DRAFT",
    },
  });

  const cage = await prisma.cage.create({ data: { clinicId: luna.id, roomId: station.id, name: "Kafazi A1", capacity: 2 } });
  await prisma.cage.create({ data: { clinicId: luna.id, roomId: station.id, name: "Kafazi A2", capacity: 1 } });
  const surgery = await prisma.surgery.create({
    data: {
      clinicId: luna.id,
      patientId: patients[1].id,
      surgeonId: vet.id,
      roomId: room1.id,
      procedureName: "Sterilizim",
      plannedAt: atTirane(1, 11),
      team: { create: { userId: nurse.id, duty: "Asistent" } },
    },
  });
  const stay = await prisma.hospitalization.create({
    data: { clinicId: luna.id, patientId: patients[2].id, cageId: cage.id, vetId: vet.id, reason: "Vëzhgim pas trajtimit", status: "TREATMENT" },
  });
  await prisma.patient.update({ where: { id: patients[2].id }, data: { status: "HOSPITALIZED" } });
  await prisma.hospitalTask.create({ data: { clinicId: luna.id, hospitalizationId: stay.id, assigneeId: nurse.id, title: "Kontrollo temperaturën" } });
  await prisma.hospitalPlan.create({ data: { hospitalizationId: stay.id, medication: "Infuzion", dose: "sipas peshës, e vendosur nga veterineri", schedule: "çdo 8 orë" } });
  const glucose = await prisma.labTest.create({
    data: {
      clinicId: luna.id,
      name: "Glukoza",
      category: "BIOCHEMISTRY",
      unit: "mg/dL",
      ranges: { create: [{ species: "DOG", low: 70, high: 120 }, { species: "CAT", low: 70, high: 150 }] },
    },
  });
  await prisma.labTest.create({
    data: { clinicId: luna.id, name: "Hematokriti", category: "HEMATOLOGY", unit: "%", ranges: { create: { species: "DOG", low: 37, high: 55 } } },
  });
  await prisma.labOrder.create({
    data: {
      clinicId: luna.id,
      patientId: patients[0].id,
      testId: glucose.id,
      requestedById: vet.id,
      collectedById: vet.id,
      approvedById: owner.id,
      status: "APPROVED",
      barcode: "LV-DEMO-GLU1",
      collectedAt: atTirane(-1, 9),
      resultedAt: atTirane(-1, 11),
      approvedAt: atTirane(-1, 12),
      results: { create: { analyte: "Glukoza", value: "96", unit: "mg/dL", refLow: 70, refHigh: 120, flag: "Brenda normës" } },
    },
  });
  await prisma.imagingStudy.create({
    data: { clinicId: luna.id, patientId: patients[0].id, authorId: vet.id, modality: "RADIOGRAPH", examinedAt: atTirane(-2, 15), report: "Pa gjetje të dukshme në radiografi." },
  });
  void surgery;

  await prisma.appointment.create({
    data: {
      clinicId: luna.id,
      patientId: patients[0].id,
      vetId: vet.id,
      branchId: lunaBranch.id,
      serviceId: kontroll.id,
      startsAt: atTirane(8, 10, 30),
      endsAt: atTirane(8, 11, 0),
      reason: "Takim i radhës",
      status: "CONFIRMED",
      confirmedAt: new Date(),
    },
  });
  await prisma.prescription.create({
    data: {
      clinicId: luna.id,
      patientId: patients[0].id,
      vetId: vet.id,
      status: "ISSUED",
      issuedAt: atTirane(-3, 12),
      notes: "Jepet pas ushqimit.",
      items: {
        create: {
          medication: "Amoksicilinë",
          dose: "Sipas peshës, e vendosur nga veterineri",
          form: "Tabletë",
          frequency: "2 herë në ditë",
          duration: "5 ditë",
          instructions: "Mos e ndërprit pa udhëzimin e veterinerit.",
        },
      },
    },
  });
  await prisma.bookingRequest.create({
    data: {
      clinicId: luna.id,
      clientId: clients[1].id,
      patientId: patients[2].id,
      branchId: lunaBranch.id,
      serviceId: kontroll.id,
      ownerName: clients[1].fullName,
      phone: clients[1].phone,
      email: clients[1].email,
      petName: patients[2].name,
      preferredAt: atTirane(3, 11),
      reason: "Kontroll i kërkuar online",
    },
  });
  await prisma.ownerMessage.create({
    data: {
      clinicId: luna.id,
      clientId: clients[0].id,
      fromOwner: false,
      body: "Luna është mirë. Kujtojmë kontrollin e radhës.",
    },
  });

  console.log("Seed i përfunduar për Klinika Luna dhe Klinika Drin.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
