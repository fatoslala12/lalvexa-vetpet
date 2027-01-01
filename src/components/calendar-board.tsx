"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppointmentBadge } from "@/components/status-badge";
import { PetPortrait } from "@/components/pet-portrait";
import { formatDate, formatTime, shiftYmd } from "@/lib/format";
import { appointmentStatusLabel } from "@/lib/labels";
import { AlbanianDateField, AlbanianDateTimeField, AlbanianTimeField } from "@/components/albanian-date-field";
import { PencilEdit, ReadField } from "@/components/pencil-edit";
import type { AppointmentStatus, Species } from "@/generated/prisma/client";

export type CalendarView = "ditor" | "javor" | "mujor" | "liste" | "veteriner" | "kabinet" | "dege";

export type CalendarAppointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string;
  status: AppointmentStatus;
  priority: number;
  vetId: string;
  vetName: string;
  roomId: string | null;
  roomName: string | null;
  branchId: string | null;
  branchName: string | null;
  serviceName: string | null;
  patientId: string;
  patient: { name: string; species: Species; portraitHue: number; photo: boolean; clientName: string };
};

type Option = { id: string; name: string };
type PatientOption = { id: string; name: string; clientName: string };

const views: Array<[CalendarView, string]> = [
  ["ditor", "Ditor"],
  ["javor", "Javor"],
  ["mujor", "Mujor"],
  ["liste", "Listë"],
  ["veteriner", "Sipas veterinerit"],
  ["kabinet", "Sipas kabinetit"],
  ["dege", "Sipas degës"],
];

const slots = Array.from({ length: 48 }, (_, index) => 8 * 60 + index * 15);

function minutesOf(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Tirane",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

function ymdOf(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Tirane",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function tiraneIso(ymd: string, minutes: number) {
  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");
  for (const offset of ["+01:00", "+02:00"]) {
    const candidate = new Date(`${ymd}T${hour}:${minute}:00${offset}`);
    const check = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Tirane",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(candidate);
    if (check === `${hour}:${minute}`) return candidate.toISOString();
  }
  return new Date(`${ymd}T${hour}:${minute}:00+01:00`).toISOString();
}

function slotOf(iso: string) {
  return Math.floor(minutesOf(iso) / 15) * 15;
}

export function CalendarBoard({
  view,
  date,
  days,
  appointments,
  patients,
  vets,
  rooms,
  branches,
  services,
  waitlist,
  hoursRows,
  absences,
  openCreate,
  canCreate,
  canUpdate,
  canOpenVisit,
  canComplete,
  monitorHref,
}: {
  view: CalendarView;
  date: string;
  days: string[];
  appointments: CalendarAppointment[];
  patients: PatientOption[];
  vets: Option[];
  rooms: Array<Option & { branchId: string | null }>;
  branches: Option[];
  services: Array<Option & { durationMin: number }>;
  waitlist: Array<{ id: string; patientId: string; patientName: string; clientName: string; priority: number; notes: string | null }>;
  hoursRows: Array<{ id: string; vetName: string; weekday: number; startMin: number; endMin: number }>;
  absences: Array<{ id: string; vetName: string; kind: string; startsAt: string; endsAt: string }>;
  openCreate: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canOpenVisit: boolean;
  canComplete: boolean;
  monitorHref: string;
}) {
  const router = useRouter();
  useEffect(() => {
    if (window.innerWidth < 768 && view === "ditor" && !new URLSearchParams(window.location.search).has("view")) {
      router.replace(`/takimet?view=liste&date=${date}`);
    }
  }, [date, router, view]);
  const [selected, setSelected] = useState<CalendarAppointment | null>(null);
  const [showForm, setShowForm] = useState(openCreate);
  const [waitPatient, setWaitPatient] = useState("");
  const weekdayNames = ["", "Hën", "Mar", "Mër", "Enj", "Pre", "Sht", "Die"];
  const step = view === "mujor" ? 30 : view === "javor" || view === "liste" ? 7 : 1;

  const columns = useMemo(() => {
    if (view === "veteriner") return vets.map((vet) => ({ id: vet.id, name: vet.name }));
    if (view === "kabinet") return rooms.map((room) => ({ id: room.id, name: room.name }));
    if (view === "dege") return branches.map((branch) => ({ id: branch.id, name: branch.name }));
    if (view === "javor") return days.map((day) => ({ id: day, name: formatDate(`${day}T12:00:00Z`) }));
    return [{ id: date, name: formatDate(`${date}T12:00:00Z`) }];
  }, [view, vets, rooms, branches, days, date]);

  function hrefFor(nextView: CalendarView, nextDate = date) {
    return `/takimet?view=${nextView}&date=${nextDate}`;
  }

  async function patch(id: string, body: Record<string, unknown>) {
    const response = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Takimi nuk u përditësua.");
      return false;
    }
    toast.success("Takimi u përditësua.");
    router.refresh();
    return true;
  }

  async function onDrop(slotYmd: string, minute: number, columnId: string) {
    if (!canUpdate) return;
    const id = window.sessionStorage.getItem("lalvexa-drag");
    if (!id) return;
    const body: Record<string, unknown> = { startsAt: tiraneIso(slotYmd, minute) };
    if (view === "veteriner") body.vetId = columnId;
    if (view === "kabinet") body.roomId = columnId;
    if (view === "dege") body.branchId = columnId;
    await patch(id, body);
  }

  async function createAppointment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const day = String(form.get("day"));
    const time = String(form.get("time"));
    const [hour, minute] = time.split(":").map(Number);
    const response = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: form.get("patientId"),
        vetId: form.get("vetId"),
        startsAt: tiraneIso(day, hour * 60 + minute),
        reason: form.get("reason"),
        roomId: form.get("roomId") || undefined,
        branchId: form.get("branchId") || undefined,
        serviceId: form.get("serviceId") || undefined,
        recurrenceWeeks: Number(form.get("recurrenceWeeks") || 1),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Takimi nuk u krijua.");
      return;
    }
    toast.success(data.created > 1 ? `U krijuan ${data.created} takime periodike.` : "Takimi u rezervua.");
    setShowForm(false);
    formEl.reset();
    router.refresh();
  }

  async function openVisit(id: string) {
    const response = await fetch(`/api/appointments/${id}/visit`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Vizita nuk u hap.");
      return;
    }
    router.push(`/vizitat/${data.visit.id}`);
  }

  async function addWaitlist(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: form.get("patientId"),
        notes: form.get("notes"),
        priority: Number(form.get("priority") || 0),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Lista e pritjes nuk u përditësua.");
      return;
    }
    toast.success("Kafsha u shtua në listën e pritjes.");
    formEl.reset();
    router.refresh();
  }

  async function closeWaitlist(id: string, status: "BOOKED" | "CANCELLED") {
    const response = await fetch(`/api/waitlist/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      toast.error("Lista e pritjes nuk u përditësua.");
      return;
    }
    router.refresh();
  }

  async function saveHours(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: form.get("userId"),
        weekday: Number(form.get("weekday")),
        startMin: Number(form.get("startHour")) * 60,
        endMin: Number(form.get("endHour")) * 60,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Orari nuk u ruajt.");
      return;
    }
    toast.success("Orari i veterinerit u ruajt.");
    router.refresh();
  }

  async function saveAbsence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/absences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: form.get("userId"),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
        kind: form.get("kind"),
        reason: form.get("reason"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Mungesa nuk u ruajt.");
      return;
    }
    toast.success("Pushimi ose mungesa u regjistrua.");
    formEl.reset();
    router.refresh();
  }

  const gridViews = view === "ditor" || view === "javor" || view === "veteriner" || view === "kabinet" || view === "dege";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {views.map(([key, label]) => (
            <Link
              key={key}
              href={hrefFor(key)}
              className={`rounded-full px-3 py-1.5 text-sm ${view === key ? "bg-primary text-primary-foreground" : "bg-muted"}`}
            >
              {label}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/pritja" className="inline-flex h-8 items-center rounded-lg border px-3 text-sm">Salla e pritjes</Link>
          <Link href={monitorHref} className="inline-flex h-8 items-center rounded-lg border px-3 text-sm" target="_blank">Monitori</Link>
          {canCreate && <Button onClick={() => setShowForm((value) => !value)}>{showForm ? "Mbyll" : "Rezervo takim"}</Button>}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link className="rounded-lg border px-3 py-1 text-sm" href={hrefFor(view, shiftYmd(date, -step))}>Para</Link>
        <p className="text-sm font-medium">{formatDate(`${date}T12:00:00Z`)}</p>
        <Link className="rounded-lg border px-3 py-1 text-sm" href={hrefFor(view, shiftYmd(date, step))}>Pas</Link>
      </div>

      {canCreate && showForm && (
        <form onSubmit={createAppointment} className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label>Kafsha</Label>
            <select name="patientId" required defaultValue={waitPatient} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
              {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name} · {patient.clientName}</option>)}
            </select>
          </div>
          <div className="space-y-1"><Label>Veterineri</Label><select name="vetId" required className="h-9 w-full rounded-lg border bg-background px-3 text-sm">{vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.name}</option>)}</select></div>
          <div className="space-y-1"><Label>Shërbimi</Label><select name="serviceId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm"><option value="">Kohëzgjatje standarde 30 min</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name} · {service.durationMin} min</option>)}</select></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1"><Label>Data</Label><AlbanianDateField name="day" required defaultValue={date} /></div>
            <div className="space-y-1"><Label>Ora</Label><AlbanianTimeField name="time" required defaultValue="09:00" /></div>
          </div>
          <div className="space-y-1"><Label>Kabineti</Label><select name="roomId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm"><option value="">Pa kabinet</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select></div>
          <div className="space-y-1"><Label>Dega</Label><select name="branchId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm"><option value="">Pa degë</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></div>
          <div className="space-y-1"><Label>Përsëritje javore</Label><Input name="recurrenceWeeks" type="number" min={1} max={12} defaultValue={1} /></div>
          <div className="space-y-1"><Label>Arsyeja</Label><Input name="reason" required minLength={3} placeholder="Kontroll klinik" /></div>
          <Button type="submit" className="md:col-span-2">Ruaj rezervimin</Button>
        </form>
      )}

      {view === "liste" && (
        <div className="space-y-2">
          {appointments.length === 0 && <p className="rounded-2xl border bg-card py-10 text-center text-sm text-muted-foreground">Nuk ka takime në këtë periudhë.</p>}
          {appointments.map((appointment) => (
            <AppointmentRow key={appointment.id} appointment={appointment} onSelect={setSelected} canUpdate={canUpdate} />
          ))}
        </div>
      )}

      {view === "mujor" && (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
          {days.map((day) => (
            <Link key={day} href={hrefFor("ditor", day)} className={`min-h-24 rounded-2xl border bg-card p-2 ${day.slice(0, 7) === date.slice(0, 7) ? "" : "opacity-50"}`}>
              <p className="text-xs font-medium">{formatDate(`${day}T12:00:00Z`)}</p>
              {appointments.filter((item) => ymdOf(item.startsAt) === day).slice(0, 3).map((item) => (
                <p key={item.id} className="truncate text-xs text-muted-foreground">{formatTime(item.startsAt)} {item.patient.name}</p>
              ))}
            </Link>
          ))}
        </div>
      )}

      {gridViews && appointments.length === 0 && (
        <p className="rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">Nuk ka takime në këtë pamje. Rezervoni një takim ose zgjidhni një ditë tjetër.</p>
      )}

      {gridViews && (
        <div className="max-h-[70vh] overflow-auto rounded-2xl border bg-card">
          <div className="grid min-w-[760px]" style={{ gridTemplateColumns: `64px repeat(${Math.max(columns.length, 1)}, minmax(140px, 1fr))` }}>
            <div className="border-b p-2 text-xs text-muted-foreground">Ora</div>
            {columns.map((column) => <div key={column.id} className="border-b border-l p-2 text-sm font-medium">{column.name}</div>)}
            {slots.map((minute) => (
              <div key={minute} className="contents">
                <div className="border-b px-2 py-2 text-xs text-muted-foreground">
                  {minute % 60 === 0 ? `${String(Math.floor(minute / 60)).padStart(2, "0")}:00` : ""}
                </div>
                {columns.map((column) => {
                  const slotYmd = view === "javor" ? column.id : date;
                  const cell = appointments.filter((item) => {
                    if (ymdOf(item.startsAt) !== slotYmd) return false;
                    if (slotOf(item.startsAt) !== minute) return false;
                    if (view === "veteriner") return item.vetId === column.id;
                    if (view === "kabinet") return item.roomId === column.id;
                    if (view === "dege") return item.branchId === column.id;
                    return true;
                  });
                  return (
                    <div
                      key={`${column.id}-${minute}`}
                      className="min-h-10 border-b border-l p-1"
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => onDrop(slotYmd, minute, column.id)}
                    >
                      {cell.map((appointment) => (
                        <button
                          key={appointment.id}
                          type="button"
                          draggable={canUpdate}
                          onDragStart={() => window.sessionStorage.setItem("lalvexa-drag", appointment.id)}
                          onClick={() => setSelected(appointment)}
                          className="mb-1 w-full rounded-lg bg-primary/10 px-2 py-1 text-left text-xs"
                        >
                          <span className="font-medium">{formatTime(appointment.startsAt)} {appointment.patient.name}</span>
                          <span className="block truncate text-muted-foreground">{appointment.reason}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {gridViews && appointments.filter((item) => ymdOf(item.startsAt) === date || view === "javor").length === 0 && (
        <p className="text-sm text-muted-foreground">Nuk ka takime në këtë pamje.</p>
      )}

      {selected && (
        <div className="space-y-3 rounded-2xl border bg-card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <PetPortrait name={selected.patient.name} species={selected.patient.species} hue={selected.patient.portraitHue} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{selected.patient.name} · {selected.patient.clientName}</p>
              <p className="text-sm text-muted-foreground">
                {formatDate(selected.startsAt)} {formatTime(selected.startsAt)}–{formatTime(selected.endsAt)} · {selected.vetName} · {selected.roomName ?? "Pa kabinet"}
                {selected.serviceName ? ` · ${selected.serviceName}` : ""}
              </p>
            </div>
            <AppointmentBadge status={selected.status} />
          </div>
          <div className="flex flex-wrap gap-2">
            {canUpdate && <Button size="sm" variant="outline" onClick={() => patch(selected.id, { status: "CONFIRMED" })}>Konfirmo</Button>}
            {canUpdate && <Button size="sm" variant="outline" onClick={() => patch(selected.id, { status: "CHECKED_IN" })}>Ka mbërritur</Button>}
            {canUpdate && <Button size="sm" variant="outline" onClick={() => patch(selected.id, { status: "WAITING" })}>Në pritje</Button>}
            {canUpdate && <Button size="sm" variant="outline" onClick={() => patch(selected.id, { status: "IN_PROGRESS" })}>Në vizitë</Button>}
            {canComplete && <Button size="sm" variant="outline" onClick={() => patch(selected.id, { status: "COMPLETED" })}>Përfundo</Button>}
            {canUpdate && <Button size="sm" variant="outline" onClick={() => patch(selected.id, { status: "CANCELLED" })}>Anulo</Button>}
            {canUpdate && <Button size="sm" variant="outline" onClick={() => patch(selected.id, { status: "NO_SHOW" })}>Nuk u paraqit</Button>}
            {canOpenVisit && <Button size="sm" onClick={() => openVisit(selected.id)}>Hap vizitën</Button>}
            <Link href={`/pacientet/${selected.patientId}`} className="inline-flex h-8 items-center rounded-lg border px-3 text-sm">Kartela</Link>
          </div>
          {canUpdate && (
            <PencilEdit
              canEdit
              title="Orari"
              view={<ReadField label="Data dhe ora" value={`${formatDate(selected.startsAt)} ${formatTime(selected.startsAt)}`} />}
            >
              {(close) => (
                <form
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    const [hour, minute] = String(form.get("time")).split(":").map(Number);
                    patch(selected.id, { startsAt: tiraneIso(String(form.get("day")), hour * 60 + minute) });
                    close();
                  }}
                >
                  <div className="space-y-1"><Label>Data</Label><AlbanianDateField key={ymdOf(selected.startsAt)} name="day" required defaultValue={ymdOf(selected.startsAt)} /></div>
                  <div className="space-y-1"><Label>Ora</Label><AlbanianTimeField key={formatTime(selected.startsAt)} name="time" required defaultValue={formatTime(selected.startsAt)} /></div>
                  <Button type="submit" size="sm" variant="outline">Riprogramo</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={close}>Anulo</Button>
                </form>
              )}
            </PencilEdit>
          )}
          <p className="text-xs text-muted-foreground">Statusi aktual: {appointmentStatusLabel[selected.status]}. Tërhiqe kartën në kalendar për të ndryshuar orarin.</p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 rounded-2xl border bg-card p-4">
          <p className="font-medium">Lista e pritjes</p>
          {waitlist.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka pacientë në pritje për vend.</p>}
          {waitlist.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-2 text-sm">
              <p>{entry.patientName} · {entry.clientName} · prioriteti {entry.priority}</p>
              {canUpdate && (
                <div className="flex gap-1">
                  <Button size="xs" variant="outline" onClick={() => { setWaitPatient(entry.patientId); setShowForm(true); }}>Rezervo</Button>
                  <Button size="xs" variant="ghost" onClick={() => closeWaitlist(entry.id, "CANCELLED")}>Hiq</Button>
                </div>
              )}
            </div>
          ))}
          {canCreate && (
            <form onSubmit={addWaitlist} className="space-y-2">
              <select name="patientId" required className="h-9 w-full rounded-lg border bg-background px-3 text-sm">{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select>
              <Input name="priority" type="number" min={0} max={9} defaultValue={1} />
              <Input name="notes" placeholder="Shënim" />
              <Button type="submit" size="sm">Shto në listë</Button>
            </form>
          )}
        </div>
        <div className="space-y-2 rounded-2xl border bg-card p-4">
          <p className="font-medium">Orari i veterinerëve</p>
          {hoursRows.length === 0 && <p className="text-sm text-muted-foreground">Pa orar individual, vlen Hën–Sht 08:00–20:00.</p>}
          {hoursRows.map((row) => (
            <p key={row.id} className="text-sm">{row.vetName} · {weekdayNames[row.weekday]} · {String(Math.floor(row.startMin / 60)).padStart(2, "0")}:00–{String(Math.floor(row.endMin / 60)).padStart(2, "0")}:00</p>
          ))}
          {canUpdate && (
            <form onSubmit={saveHours} className="grid gap-2">
              <select name="userId" className="h-9 rounded-lg border bg-background px-3 text-sm">{vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.name}</option>)}</select>
              <select name="weekday" className="h-9 rounded-lg border bg-background px-3 text-sm" defaultValue="1">
                {weekdayNames.slice(1).map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
              </select>
              <div className="flex gap-2"><Input name="startHour" type="number" min={0} max={23} defaultValue={8} /><Input name="endHour" type="number" min={1} max={24} defaultValue={20} /></div>
              <Button type="submit" size="sm">Ruaj orarin</Button>
            </form>
          )}
        </div>
        <div className="space-y-2 rounded-2xl border bg-card p-4">
          <p className="font-medium">Pushimet dhe mungesat</p>
          {absences.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka pushime ose mungesa të regjistruara.</p>}
          {absences.map((absence) => (
            <p key={absence.id} className="text-sm">{absence.vetName} · {absence.kind === "PUSHIM" ? "Pushim" : absence.kind === "MUNGESË" ? "Mungesë" : absence.kind === "TRAJNIM" ? "Trajnim" : absence.kind} · {formatDate(absence.startsAt)}</p>
          ))}
          {canUpdate && (
            <form onSubmit={saveAbsence} className="grid gap-2">
              <select name="userId" className="h-9 rounded-lg border bg-background px-3 text-sm">{vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.name}</option>)}</select>
              <AlbanianDateTimeField name="startsAt" required />
              <AlbanianDateTimeField name="endsAt" required />
              <select name="kind" className="h-9 rounded-lg border bg-background px-3 text-sm">
                <option value="PUSHIM">Pushim</option>
                <option value="MUNGESË">Mungesë</option>
                <option value="TRAJNIM">Trajnim</option>
              </select>
              <Input name="reason" placeholder="Arsyeja" />
              <Button type="submit" size="sm">Ruaj mungesën</Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function AppointmentRow({
  appointment,
  onSelect,
  canUpdate,
}: {
  appointment: CalendarAppointment;
  onSelect: (appointment: CalendarAppointment) => void;
  canUpdate: boolean;
}) {
  return (
    <button
      type="button"
      draggable={canUpdate}
      onDragStart={() => window.sessionStorage.setItem("lalvexa-drag", appointment.id)}
      onClick={() => onSelect(appointment)}
      className="flex w-full items-center gap-3 rounded-2xl border bg-card p-3 text-left"
    >
      <PetPortrait name={appointment.patient.name} species={appointment.patient.species} hue={appointment.patient.portraitHue} size={44} />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{formatDate(appointment.startsAt)} {formatTime(appointment.startsAt)} · {appointment.patient.name}</p>
        <p className="text-sm text-muted-foreground">{appointment.reason} · {appointment.patient.clientName} · {appointment.vetName}</p>
      </div>
      <AppointmentBadge status={appointment.status} />
    </button>
  );
}
