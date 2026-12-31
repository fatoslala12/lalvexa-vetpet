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
  const [patients, clients, invoices] = await Promise.all([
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
              { client: { firstName: { contains: query, mode: "insensitive" } } },
              { client: { lastName: { contains: query, mode: "insensitive" } } },
              { client: { phone: { contains: query, mode: "insensitive" } } },
            ],
          },
          take: 6,
          include: { client: true },
        })
      : Promise.resolve([]),
    userCan(user, "clients", "VIEW") && user.role !== "PET_OWNER"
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
  ]);

  return NextResponse.json({
    results: [
      ...patients.map((patient) => ({
        id: patient.id,
        type: "Pacient",
        title: patient.name,
        subtitle: patient.client.fullName,
        href: user.role === "PET_OWNER" ? `/portali/${patient.id}` : `/pacientet/${patient.id}`,
      })),
      ...clients.map((client) => ({
        id: client.id,
        type: "Klient",
        title: client.fullName,
        subtitle: client.phone,
        href: `/klientet/${client.id}`,
      })),
      ...invoices.map((invoice) => ({
        id: invoice.id,
        type: "Faturë",
        title: invoice.number,
        subtitle: invoice.status,
        href: "/faturat",
      })),
    ],
  });
}
