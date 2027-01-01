import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { assertBookable } from "@/lib/schedule";
import { notifyClinicStaff, notifyOwner } from "@/lib/notify";

export async function clinicBySlug(slug: string) {
  const clinic = await prisma.clinic.findUnique({
    where: { slug },
    include: {
      branches: { where: { active: true }, orderBy: { name: "asc" } },
      services: { where: { active: true }, orderBy: { name: "asc" } },
    },
  });
  if (!clinic?.active) return null;
  return clinic;
}

async function pickVet(clinicId: string, startsAt: Date, durationMin: number) {
  const vets = await prisma.user.findMany({
    where: { clinicId, active: true, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } },
    orderBy: { fullName: "asc" },
  });
  const endsAt = new Date(startsAt.getTime() + durationMin * 60 * 1000);
  for (const vet of vets) {
    const blocked = await assertBookable({ clinicId, vetId: vet.id, startsAt, endsAt });
    if (!blocked) return { vet, endsAt };
  }
  return null;
}

async function ensurePatient(input: {
  clinicId: string;
  clientId: string | null;
  patientId: string | null;
  ownerName: string;
  phone: string;
  email: string | null;
  petName: string;
}) {
  if (input.patientId && input.clientId) {
    const patient = await prisma.patient.findFirst({
      where: { id: input.patientId, clinicId: input.clinicId, clientId: input.clientId },
    });
    if (patient) return patient;
  }

  let client = input.clientId
    ? await prisma.client.findFirst({ where: { id: input.clientId, clinicId: input.clinicId } })
    : null;
  if (!client && input.email) {
    client = await prisma.client.findFirst({
      where: { clinicId: input.clinicId, email: { equals: input.email, mode: "insensitive" } },
    });
  }
  if (!client) {
    client = await prisma.client.findFirst({ where: { clinicId: input.clinicId, phone: input.phone } });
  }
  if (!client) {
    const [firstName, ...rest] = input.ownerName.trim().split(/\s+/);
    client = await prisma.client.create({
      data: {
        clinicId: input.clinicId,
        firstName: firstName || input.ownerName,
        lastName: rest.join(" ") || firstName || input.ownerName,
        fullName: input.ownerName.trim(),
        phone: input.phone,
        email: input.email,
        city: "Tiranë",
      },
    });
  }

  const existing = await prisma.patient.findFirst({
    where: { clinicId: input.clinicId, clientId: client.id, name: { equals: input.petName.trim(), mode: "insensitive" } },
  });
  if (existing) return existing;

  return prisma.patient.create({
    data: {
      clinicId: input.clinicId,
      clientId: client.id,
      patientCode: `VP-${randomBytes(4).toString("hex").toUpperCase()}`,
      qrToken: `qr_${randomBytes(12).toString("hex")}`,
      name: input.petName.trim(),
      species: "DOG",
      breed: "E panjohur",
      sex: "UNKNOWN",
    },
  });
}

export async function confirmBooking(requestId: string, clinicId: string) {
  const request = await prisma.bookingRequest.findFirst({
    where: { id: requestId, clinicId, status: "PENDING" },
  });
  if (!request) return { error: "Kërkesa nuk u gjet.", status: 404 as const };

  const service = request.serviceId
    ? await prisma.clinicService.findFirst({ where: { id: request.serviceId, clinicId, active: true } })
    : null;
  const durationMin = service?.durationMin ?? 30;
  const slot = await pickVet(clinicId, request.preferredAt, durationMin);
  if (!slot) return { error: "Nuk ka orar të lirë për këtë kërkesë.", status: 409 as const };

  const patient = await ensurePatient({
    clinicId,
    clientId: request.clientId,
    patientId: request.patientId,
    ownerName: request.ownerName,
    phone: request.phone,
    email: request.email,
    petName: request.petName,
  });

  const appointment = await prisma.appointment.create({
    data: {
      clinicId,
      patientId: patient.id,
      vetId: slot.vet.id,
      serviceId: service?.id,
      branchId: request.branchId,
      startsAt: request.preferredAt,
      endsAt: slot.endsAt,
      reason: request.reason,
      status: "CONFIRMED",
      confirmedAt: new Date(),
    },
  });

  await prisma.bookingRequest.update({
    where: { id: request.id },
    data: {
      status: "CONFIRMED",
      appointmentId: appointment.id,
      clientId: patient.clientId,
      patientId: patient.id,
    },
  });

  const ownerUser = await prisma.user.findFirst({
    where: { clinicId, clientId: patient.clientId, role: "PET_OWNER", active: true },
  });
  const client = await prisma.client.findUnique({ where: { id: patient.clientId } });
  await notifyOwner({
    clinicId,
    userId: ownerUser?.id,
    email: client?.email ?? request.email,
    phone: client?.phone ?? request.phone,
    title: "Takimi u konfirmua",
    body: `${patient.name} · ${request.reason}`,
    href: "/portali/takimet",
  });

  return { appointment, status: 200 as const };
}

export async function submitBooking(input: {
  clinicId: string;
  autoConfirm: boolean;
  clientId?: string | null;
  patientId?: string | null;
  branchId?: string | null;
  serviceId?: string | null;
  ownerName: string;
  phone: string;
  email?: string | null;
  petName: string;
  preferredAt: Date;
  reason: string;
}) {
  const request = await prisma.bookingRequest.create({
    data: {
      clinicId: input.clinicId,
      clientId: input.clientId ?? null,
      patientId: input.patientId ?? null,
      branchId: input.branchId ?? null,
      serviceId: input.serviceId ?? null,
      ownerName: input.ownerName,
      phone: input.phone,
      email: input.email ?? null,
      petName: input.petName,
      preferredAt: input.preferredAt,
      reason: input.reason,
    },
  });

  await notifyClinicStaff(
    input.clinicId,
    "Kërkesë e re rezervimi",
    `${input.petName} · ${input.ownerName}`,
    "/takimet",
  );

  if (!input.autoConfirm) {
    return { request, confirmed: false };
  }

  const knownPatient = input.patientId && input.clientId
    ? await prisma.patient.findFirst({
        where: { id: input.patientId, clinicId: input.clinicId, clientId: input.clientId },
      })
    : input.email
      ? await prisma.patient.findFirst({
          where: {
            clinicId: input.clinicId,
            name: { equals: input.petName, mode: "insensitive" },
            client: { email: { equals: input.email, mode: "insensitive" } },
          },
        })
      : null;

  if (!knownPatient) {
    return { request, confirmed: false };
  }

  await prisma.bookingRequest.update({
    where: { id: request.id },
    data: { clientId: knownPatient.clientId, patientId: knownPatient.id },
  });
  const confirmed = await confirmBooking(request.id, input.clinicId);
  if ("error" in confirmed) {
    return { request, confirmed: false, note: confirmed.error };
  }
  return { request: { ...request, status: "CONFIRMED" as const }, confirmed: true, appointmentId: confirmed.appointment.id };
}
