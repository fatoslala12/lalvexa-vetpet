import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).max(80).optional(),
  species: z.enum(["DOG", "CAT", "BIRD", "RABBIT", "HORSE", "EXOTIC", "OTHER"]).optional(),
  speciesName: z.string().max(80).nullable().optional(),
  breed: z.string().min(1).max(80).optional(),
  sex: z.enum(["MALE", "FEMALE", "UNKNOWN"]).optional(),
  birthDate: z.string().nullable().optional(),
  color: z.string().max(40).optional(),
  microchip: z.string().max(40).optional(),
  passportNumber: z.string().max(40).optional(),
  approximateAge: z.string().max(40).optional(),
  allergies: z.string().max(200).optional(),
  chronicConditions: z.string().max(200).optional(),
  sterilization: z.enum(["INTACT", "STERILIZED", "UNKNOWN"]).optional(),
  status: z.enum(["ACTIVE", "HOSPITALIZED", "DECEASED"]).optional(),
  primaryVetId: z.string().nullable().optional(),
  sharePublicName: z.boolean().optional(),
  sharePublicSpecies: z.boolean().optional(),
  sharePublicVaccines: z.boolean().optional(),
  sharePublicContact: z.boolean().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("patients", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat janë të pavlefshme." }, { status: 400 });

  const existing = await prisma.patient.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!existing) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });

  if (parsed.data.microchip) {
    const duplicate = await prisma.patient.findFirst({
      where: { clinicId: auth.user.clinicId, microchip: parsed.data.microchip, NOT: { id: existing.id } },
    });
    if (duplicate) return NextResponse.json({ error: "Ky mikroçip është i regjistruar." }, { status: 409 });
  }

  if (parsed.data.primaryVetId) {
    const vet = await prisma.user.findFirst({
      where: { id: parsed.data.primaryVetId, clinicId: auth.user.clinicId, active: true },
    });
    if (!vet) return NextResponse.json({ error: "Veterineri nuk u gjet në këtë klinikë." }, { status: 404 });
  }

  const { birthDate, ...rest } = parsed.data;
  const patient = await prisma.patient.update({
    where: { id: existing.id },
    data: {
      ...rest,
      ...(birthDate !== undefined ? { birthDate: birthDate ? new Date(birthDate) : null } : {}),
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "patients",
    resourceId: patient.id,
  });
  return NextResponse.json({ patient });
}
