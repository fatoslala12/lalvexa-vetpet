import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/csrf";
import { clinicBySlug, submitBooking } from "@/lib/booking";
import { hitRateLimit } from "@/lib/redis";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  ownerName: z.string().min(2).max(80),
  phone: z.string().min(5).max(40),
  email: z.string().email().optional().or(z.literal("")),
  petName: z.string().min(1).max(60),
  patientId: z.string().optional(),
  branchId: z.string().optional(),
  serviceId: z.string().optional(),
  preferredAt: z.string().min(1),
  reason: z.string().min(3).max(180),
});

function hoursText(value: unknown) {
  if (value && typeof value === "object" && "text" in value) return String((value as { text?: string }).text ?? "");
  return "";
}

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const clinic = await clinicBySlug(slug);
  if (!clinic || !clinic.bookingEnabled) {
    return NextResponse.json({ error: "Rezervimi publik nuk është i hapur." }, { status: 404 });
  }
  return NextResponse.json({
    clinic: {
      name: clinic.name,
      slug: clinic.slug,
      city: clinic.city,
      address: clinic.address,
      phone: clinic.phone,
      hours: hoursText(clinic.workingHours),
      autoConfirm: clinic.bookingAutoConfirm,
      branches: clinic.branches.map((branch) => ({ id: branch.id, name: branch.name, address: branch.address, phone: branch.phone })),
      services: clinic.services.map((service) => ({ id: service.id, name: service.name, durationMin: service.durationMin })),
    },
  });
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await hitRateLimit(`booking:${ip}`, 8, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Shumë kërkesa. Provo përsëri më vonë." }, { status: 429 });
  }

  const { slug } = await context.params;
  const clinic = await clinicBySlug(slug);
  if (!clinic || !clinic.bookingEnabled) {
    return NextResponse.json({ error: "Rezervimi publik nuk është i hapur." }, { status: 404 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Të dhënat e rezervimit janë të paplota." }, { status: 400 });
  const preferredAt = new Date(parsed.data.preferredAt);
  if (Number.isNaN(preferredAt.getTime()) || preferredAt.getTime() < Date.now() - 60_000) {
    return NextResponse.json({ error: "Zgjidh një orar të ardhshëm." }, { status: 400 });
  }

  if (parsed.data.branchId) {
    const branch = clinic.branches.find((item) => item.id === parsed.data.branchId);
    if (!branch) return NextResponse.json({ error: "Dega nuk u gjet." }, { status: 404 });
  }
  if (parsed.data.serviceId) {
    const service = clinic.services.find((item) => item.id === parsed.data.serviceId);
    if (!service) return NextResponse.json({ error: "Shërbimi nuk u gjet." }, { status: 404 });
  }

  const session = await getSessionUser();
  let clientId: string | null = null;
  let patientId: string | null = null;
  if (session?.role === "PET_OWNER" && session.clinicId === clinic.id && session.clientId) {
    clientId = session.clientId;
    if (parsed.data.patientId) {
      const patient = await prisma.patient.findFirst({
        where: { id: parsed.data.patientId, clinicId: clinic.id, clientId: session.clientId },
      });
      if (!patient) return NextResponse.json({ error: "Kafsha nuk u gjet." }, { status: 404 });
      patientId = patient.id;
    }
  }

  const result = await submitBooking({
    clinicId: clinic.id,
    autoConfirm: clinic.bookingAutoConfirm,
    clientId,
    patientId,
    branchId: parsed.data.branchId,
    serviceId: parsed.data.serviceId,
    ownerName: parsed.data.ownerName,
    phone: parsed.data.phone,
    email: parsed.data.email || null,
    petName: parsed.data.petName,
    preferredAt,
    reason: parsed.data.reason,
  });

  return NextResponse.json({
    ok: true,
    confirmed: result.confirmed,
    message: result.confirmed
      ? "Takimi u konfirmua."
      : "Kërkesa u dërgua. Klinika do ta konfirmojë.",
  });
}
