"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppointmentBadge } from "@/components/status-badge";
import { PetPortrait } from "@/components/pet-portrait";
import { formatTime } from "@/lib/format";
import type { AppointmentStatus, Species } from "@/generated/prisma/client";

type Row = {
  id: string;
  status: AppointmentStatus;
  priority: number;
  startsAt: string;
  arrivedAt: string | null;
  vetName: string;
  roomName: string | null;
  patientId: string;
  patientName: string;
  species: Species;
  portraitHue: number;
  photo: boolean;
  ownerName: string;
};

function waitLabel(arrivedAt: string | null, startsAt: string, now: number) {
  const from = new Date(arrivedAt ?? startsAt).getTime();
  const minutes = Math.max(0, Math.round((now - from) / 60000));
  return `${minutes} min`;
}

export function WaitingRoom({
  initial,
  canUpdate,
  canOpenVisit,
  monitorHref,
}: {
  initial: Row[];
  canUpdate: boolean;
  canOpenVisit: boolean;
  monitorHref: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 30000);
    const refresh = window.setInterval(() => {
      fetch("/api/waiting-room")
        .then((response) => response.json())
        .then((data) => {
          if (Array.isArray(data.appointments)) setRows(data.appointments);
        })
        .catch(() => undefined);
    }, 15000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(refresh);
    };
  }, []);

  async function patch(id: string, body: Record<string, unknown>) {
    const response = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Takimi nuk u përditësua.");
      return;
    }
    toast.success("Salla e pritjes u përditësua.");
    const latest = await fetch("/api/waiting-room").then((item) => item.json()).catch(() => null);
    if (latest?.appointments) setRows(latest.appointments);
    router.refresh();
  }

  async function openVisit(id: string) {
    const response = await fetch(`/api/appointments/${id}/visit`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Vizita nuk u hap.");
      return;
    }
    router.push(`/pacientet/${data.patientId}?tab=vizitat`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Link href="/takimet" className="inline-flex h-8 items-center rounded-lg border px-3 text-sm">Kalendari</Link>
        <Link href={monitorHref} target="_blank" className="inline-flex h-8 items-center rounded-lg border px-3 text-sm">Hap monitorin</Link>
      </div>
      {rows.length === 0 && (
        <p className="rounded-2xl border bg-card py-12 text-center text-sm text-muted-foreground">Nuk ka kafshë në sallën e pritjes.</p>
      )}
      <div className="grid gap-3">
        {rows.map((row) => (
          <div key={row.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-4 md:flex-row md:items-center">
            {row.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/patients/${row.patientId}/photo`} alt={row.patientName} className="size-16 rounded-2xl object-cover" />
            ) : (
              <PetPortrait name={row.patientName} species={row.species} hue={row.portraitHue} size={64} />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{row.patientName} · {row.ownerName}</p>
              <p className="text-sm text-muted-foreground">
                Mbërritja {row.arrivedAt ? formatTime(row.arrivedAt) : "ende pa u shënuar"} · {row.vetName} · {row.roomName ?? "Pa kabinet"}
              </p>
              <p className="text-sm text-muted-foreground">Pritja {waitLabel(row.arrivedAt, row.startsAt, now)} · Prioriteti {row.priority}</p>
            </div>
            <AppointmentBadge status={row.status} />
            {canUpdate && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => patch(row.id, { status: "CHECKED_IN" })}>Ka mbërritur</Button>
                <Button size="sm" variant="outline" onClick={() => patch(row.id, { status: "WAITING" })}>Në pritje</Button>
                <Button size="sm" variant="outline" onClick={() => patch(row.id, { status: "IN_PROGRESS" })}>Në vizitë</Button>
                <Button size="sm" variant="outline" onClick={() => patch(row.id, { priority: Math.min(9, row.priority + 1) })}>Rrit prioritetin</Button>
                {canOpenVisit && <Button size="sm" onClick={() => openVisit(row.id)}>Hap vizitën</Button>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
