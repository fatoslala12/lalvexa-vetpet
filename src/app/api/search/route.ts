import { NextResponse } from "next/server";
import { getSessionUser, patientScope, userCan } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!user.clinicId || user.role === "SUPER_ADMIN") {
    return NextResponse.json({ results: [] });
  }

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) return NextResponse.json({ results: [] });

  const scope = patientScope(user);
  const staff = user.role !== "PET_OWNER";
  const [patients, clients, invoices, visits, appointments, products] = await Promise.all([
    userCan(user, "patients", "VIEW")
      ? prisma.patient.findMany({
          where: {
            ...scope,
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { breed: { contains: query, mode: "insensitive" } },
              { microchip: { contains: query, mode: "insensitive" } },
              { patientCode: { contains: query, mode: "insensitive" } },
              { client: { fullName: { contains: query, mode: "insensitive" } } },
              { client: { phone: { contains: query, mode: "insensitive" } } },
            ],
          },
          take: 6,
          include: { client: true },
        })
      : Promise.resolve([]),
    userCan(user, "clients", "VIEW") && staff
      ? prisma.client.findMany({
          where: {
            clinicId: user.clinicId,
            OR: [
              { fullName: { contains: query, mode: "insensitive" } },
              { phone: { contains: query, mode: "insensitive" } },
            ],
          },
          take: 6,
        })
      : Promise.resolve([]),
    userCan(user, "invoices", "VIEW")
      ? prisma.invoice.findMany({
          where: {
            clinicId: user.clinicId,
            ...(user.role === "PET_OWNER" ? { clientId: user.clientId ?? "__none__" } : {}),
            number: { contains: query, mode: "insensitive" },
          },
          take: 4,
        })
      : Promise.resolve([]),
    staff && userCan(user, "clinical_records", "VIEW")
      ? prisma.visit.findMany({
          where: {
            clinicId: user.clinicId,
            OR: [
              { complaint: { contains: query, mode: "insensitive" } },
              { diagnosis: { contains: query, mode: "insensitive" } },
              { patient: { name: { contains: query, mode: "insensitive" } } },
            ],
          },
          include: { patient: true },
          take: 5,
        })
      : Promise.resolve([]),
    staff && userCan(user, "appointments", "VIEW")
      ? prisma.appointment.findMany({
          where: {
            clinicId: user.clinicId,
            OR: [
              { reason: { contains: query, mode: "insensitive" } },
              { patient: { name: { contains: query, mode: "insensitive" } } },
            ],
          },
          include: { patient: true },
          take: 5,
        })
      : Promise.resolve([]),
    staff && userCan(user, "pharmacy", "VIEW")
      ? prisma.inventoryItem.findMany({
          where: {
            clinicId: user.clinicId,
            active: true,
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { sku: { contains: query, mode: "insensitive" } },
              { barcode: { contains: query, mode: "insensitive" } },
            ],
          },
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    results: [
      ...patients.map((patient) => ({
        id: patient.id,
        type: patient.microchip && patient.microchip.includes(query) ? "Mikroçip" : "Kafshë",
        title: patient.name,
        subtitle: `${patient.client.fullName}${patient.microchip ? ` · ${patient.microchip}` : ""}`,
        href: user.role === "PET_OWNER" ? `/portali/kafshet/${patient.id}` : `/pacientet/${patient.id}`,
      })),
      ...clients.map((client) => ({
        id: client.id,
        type: "Pronar",
        title: client.fullName,
        subtitle: client.phone,
        href: `/klientet/${client.id}`,
      })),
      ...visits.map((visit) => ({
        id: visit.id,
        type: "Vizitë",
        title: visit.patient.name,
        subtitle: visit.diagnosis || visit.complaint,
        href: `/vizitat/${visit.id}`,
      })),
      ...appointments.map((appointment) => ({
        id: appointment.id,
        type: "Takim",
        title: appointment.patient.name,
        subtitle: appointment.reason,
        href: `/takimet`,
      })),
      ...invoices.map((invoice) => ({
        id: invoice.id,
        type: "Faturë",
        title: invoice.number,
        subtitle: invoice.status,
        href: user.role === "PET_OWNER" ? "/portali/faturat" : `/faturat/${invoice.id}`,
      })),
      ...products.map((product) => ({
        id: product.id,
        type: "Produkt",
        title: product.name,
        subtitle: product.sku,
        href: `/farmacia?tab=produktet&produkt=${product.id}`,
      })),
    ],
  });
}
