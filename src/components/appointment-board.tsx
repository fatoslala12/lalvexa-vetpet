"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppointmentBadge } from "@/components/status-badge";
import { PetPortrait } from "@/components/pet-portrait";
import { formatTime } from "@/lib/format";
import type { AppointmentStatus, Species } from "@/generated/prisma/client";

type Row = {
  id: string;
  startsAt: string;
  reason: string;
  room: string | null;
  status: AppointmentStatus;
  patient: { name: string; species: Species; portraitHue: number; clientName: string };
  vetName: string;
};

const nextStatus: Partial<Record<AppointmentStatus, AppointmentStatus>> = {
  SCHEDULED: "CHECKED_IN",
  CHECKED_IN: "IN_PROGRESS",
  IN_PROGRESS: "COMPLETED",
};

const nextLabel: Partial<Record<AppointmentStatus, string>> = {
  SCHEDULED: "Regjistro",
  CHECKED_IN: "Fillo vizitën",
  IN_PROGRESS: "Përfundo",
};

export function AppointmentBoard({
  appointments,
  patients,
  vets,
  openCreate,
  canCreate,
  canAdvance,
}: {
  appointments: Row[];
  patients: { id: string; name: string }[];
  vets: { id: string; fullName: string }[];
  openCreate: boolean;
  canCreate: boolean;
  canAdvance: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(openCreate);
  const [pending, setPending] = useState(false);
  const defaultStart = useMemo(() => {
    const date = new Date();
    date.setMinutes(0, 0, 0);
    date.setHours(date.getHours() + 1);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }, []);

  async function updateStatus(id: string, status: AppointmentStatus) {
    const response = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      toast.error("Statusi nuk u përditësua.");
      return;
    }
    toast.success("Takimi u përditësua.");
    router.refresh();
  }

  async function createAppointment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const response = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: form.get("patientId"),
        vetId: form.get("vetId"),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        reason: form.get("reason"),
        room: form.get("room"),
      }),
    });
    setPending(false);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      toast.error(data.error ?? "Takimi nuk u krijua.");
      return;
    }
    toast.success("Takimi u shtua në axhendë.");
    setShowForm(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canCreate && (
      <div className="flex justify-end">
        <Button onClick={() => setShowForm((value) => !value)}>{showForm ? "Mbyll formularin" : "Takim i ri"}</Button>
      </div>
      )}
      {canCreate && showForm && (
        <form onSubmit={createAppointment} className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="patientId">Pacienti</Label>
            <select id="patientId" name="patientId" required className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>{patient.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="vetId">Veterineri</Label>
            <select id="vetId" name="vetId" required className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
              {vets.map((vet) => (
                <option key={vet.id} value={vet.id}>{vet.fullName}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="startsAt">Data dhe ora</Label>
            <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={defaultStart} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="room">Dhoma</Label>
            <Input id="room" name="room" placeholder="Dhoma 1" />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="reason">Arsyeja</Label>
            <Input id="reason" name="reason" required minLength={3} placeholder="Kontroll rutinë" />
          </div>
          <Button type="submit" disabled={pending} className="md:col-span-2">
            {pending ? "Duke ruajtur…" : "Ruaj takimin"}
          </Button>
        </form>
      )}
      <div className="space-y-2">
        {appointments.length === 0 && (
          <p className="rounded-2xl border bg-card py-10 text-center text-sm text-muted-foreground">Nuk ka takime për këtë ditë.</p>
        )}
        {appointments.map((appointment) => (
          <div key={appointment.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-3 md:flex-row md:items-center">
            <PetPortrait name={appointment.patient.name} species={appointment.patient.species} hue={appointment.patient.portraitHue} size={48} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{formatTime(appointment.startsAt)} · {appointment.patient.name}</p>
              <p className="text-sm text-muted-foreground">
                {appointment.reason} · {appointment.patient.clientName} · {appointment.vetName}
                {appointment.room ? ` · ${appointment.room}` : ""}
              </p>
            </div>
            <AppointmentBadge status={appointment.status} />
            {canAdvance && nextStatus[appointment.status] && (
              <Button size="sm" variant="outline" onClick={() => updateStatus(appointment.id, nextStatus[appointment.status]!)}>
                {nextLabel[appointment.status]}
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
