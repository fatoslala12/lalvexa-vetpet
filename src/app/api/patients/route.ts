import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { newQrToken, nextPatientCode } from "@/lib/chart";

const schema = z.object({
  clientId: z.string().min(1),
  name: z.string().min(1).max(80),
  species: z.enum(["DOG", "CAT", "BIRD", "RABBIT", "HORSE", "EXOTIC", "OTHER"]),
  speciesName: z.string().max(80).optional(),
  breed: z.string().min(1).max(80),
  sex: z.enum(["MALE", "FEMALE", "UNKNOWN"]),
  birthDate: z.string().optional(),
  approximateAge: z.string().max(40).optional(),
  weightKg: z.number().positive().max(2000).optional(),
  color: z.string().max(40).optional(),
  microchip: z.string().max(40).optional(),
  passportNumber: z.string().max(40).optional(),
  sterilization: z.enum(["INTACT", "STERILIZED", "UNKNOWN"]).optional(),
  allergies: z.string().max(200).optional(),
  chronicConditions: z.string().max(200).optional(),
  primaryVetId: z.string().optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("patients", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat e kafshës janë të paplota." }, { status: 400 });

  const client = await prisma.client.findFirst({ where: { id: parsed.data.clientId, clinicId: auth.user.clinicId } });
  if (!client) return NextResponse.json({ error: "Pronari nuk u gjet në këtë klinikë." }, { status: 404 });

  if (parsed.data.microchip) {
    const duplicate = await prisma.patient.findFirst({
      where: { clinicId: auth.user.clinicId, microchip: parsed.data.microchip },
    });
    if (duplicate) return NextResponse.json({ error: "Ky mikroçip është i regjistruar." }, { status: 409 });
  }

  if (parsed.data.primaryVetId) {
    const vet = await prisma.user.findFirst({
      where: { id: parsed.data.primaryVetId, clinicId: auth.user.clinicId, active: true },
    });
    if (!vet) return NextResponse.json({ error: "Veterineri nuk u gjet në këtë klinikë." }, { status: 404 });
  }

  const patient = await prisma.patient.create({
    data: {
      clinicId: auth.user.clinicId,
      clientId: client.id,
      patientCode: await nextPatientCode(auth.user.clinicId),
      qrToken: newQrToken(),
      name: parsed.data.name,
      species: parsed.data.species,
      speciesName: parsed.data.speciesName,
      breed: parsed.data.breed,
      sex: parsed.data.sex,
      birthDate: parsed.data.birthDate ? new Date(parsed.data.birthDate) : null,
      approximateAge: parsed.data.approximateAge,
      weightKg: parsed.data.weightKg,
      color: parsed.data.color,
      microchip: parsed.data.microchip,
      passportNumber: parsed.data.passportNumber,
      sterilization: parsed.data.sterilization ?? "UNKNOWN",
      allergies: parsed.data.allergies,
      chronicConditions: parsed.data.chronicConditions,
      primaryVetId: parsed.data.primaryVetId,
    },
  });

  if (parsed.data.weightKg) {
    await prisma.weightEntry.create({
      data: {
        clinicId: auth.user.clinicId,
        patientId: patient.id,
        authorId: auth.user.id,
        weightKg: parsed.data.weightKg,
        measuredAt: new Date(),
      },
    });
  }

  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "patients",
    resourceId: patient.id,
  });
  return NextResponse.json({ patient });
}
