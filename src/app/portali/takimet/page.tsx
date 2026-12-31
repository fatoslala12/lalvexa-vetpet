import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { BookingForm, ChangeForm } from "@/components/portal-forms";
import { Skeleton } from "@/components/ui/skeleton";

async function Appointments() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const [clinic, patients, appointments, requests] = await Promise.all([
    prisma.clinic.findUnique({
      where: { id: user.clinicId },
      include: {
        branches: { where: { active: true }, orderBy: { name: "asc" } },
        services: { where: { active: true }, orderBy: { name: "asc" } },
      },
    }),
    prisma.patient.findMany({ where: { clinicId: user.clinicId, clientId: user.clientId }, orderBy: { name: "asc" } }),
    prisma.appointment.findMany({
      where: { clinicId: user.clinicId, patient: { clientId: user.clientId }, startsAt: { gte: new Date() } },
      include: { patient: true },
      orderBy: { startsAt: "asc" },
      take: 12,
    }),
    prisma.bookingRequest.findMany({
      where: { clinicId: user.clinicId, clientId: user.clientId },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Takimet</h1>
      <BookingForm
        autoConfirm={Boolean(clinic?.bookingAutoConfirm)}
        patients={patients.map((patient) => ({ id: patient.id, name: patient.name }))}
        branches={(clinic?.branches ?? []).map((branch) => ({ id: branch.id, name: branch.name }))}
        services={(clinic?.services ?? []).map((service) => ({ id: service.id, name: service.name }))}
      />
      <section className="rounded-[28px] bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Takimet e ardhshme</h2>
        {appointments.length === 0 && <p className="mt-2 text-sm text-[#5d6b64]">Nuk ke takim të planifikuar.</p>}
        {appointments.map((appointment) => (
          <p key={appointment.id} className="mt-2 text-sm">{appointment.patient.name} · {formatDateTime(appointment.startsAt)} · {appointment.reason}</p>
        ))}
      </section>
      <ChangeForm appointments={appointments.filter((item) => item.status === "SCHEDULED" || item.status === "CONFIRMED").map((item) => ({
        id: item.id,
        label: `${item.patient.name} · ${formatDateTime(item.startsAt)}`,
      }))} />
      <section className="rounded-[28px] bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Kërkesat e mia</h2>
        {requests.length === 0 && <p className="mt-2 text-sm text-[#5d6b64]">Nuk ka kërkesa rezervimi.</p>}
        {requests.map((request) => (
          <p key={request.id} className="mt-2 text-sm">{request.petName} · {formatDateTime(request.preferredAt)} · {request.status === "PENDING" ? "Në pritje" : request.status === "CONFIRMED" ? "E konfirmuar" : "E refuzuar"}</p>
        ))}
      </section>
    </div>
  );
}

export default function AppointmentsPage() {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><Appointments /></Suspense>;
}
