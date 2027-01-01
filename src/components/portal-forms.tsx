"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FileField } from "@/components/file-field";
import { AlbanianDateTimeField } from "@/components/albanian-date-field";
import { PencilEdit, ReadField } from "@/components/pencil-edit";

export function BookingForm({
  patients,
  branches,
  services,
  autoConfirm,
}: {
  patients: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  services: { id: string; name: string }[];
  autoConfirm: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const response = await fetch("/api/portal/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: form.get("patientId"),
        branchId: form.get("branchId") || undefined,
        serviceId: form.get("serviceId") || undefined,
        preferredAt: new Date(String(form.get("preferredAt"))).toISOString(),
        reason: form.get("reason"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) return toast.error(data.error ?? "Rezervimi nuk u dërgua.");
    toast.success(data.message ?? "Kërkesa u dërgua.");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-[28px] bg-white p-4 shadow-sm">
      <p className="text-sm text-[#5d6b64]">{autoConfirm ? "Takimi konfirmohet automatikisht kur kafsha është e regjistruar." : "Rezervimi vjen si kërkesë dhe klinika e konfirmon."}</p>
      <select name="patientId" required className="h-11 w-full rounded-2xl border border-[#eadfce] bg-[#fffaf4] px-3 text-sm">
        {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
      </select>
      <select name="branchId" className="h-11 w-full rounded-2xl border border-[#eadfce] bg-[#fffaf4] px-3 text-sm">
        <option value="">Çdo degë</option>
        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select>
      <select name="serviceId" className="h-11 w-full rounded-2xl border border-[#eadfce] bg-[#fffaf4] px-3 text-sm">
        <option value="">Shërbimi</option>
        {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
      </select>
      <AlbanianDateTimeField name="preferredAt" required />
      <input name="reason" required minLength={3} placeholder="Arsyeja e vizitës" className="h-11 w-full rounded-2xl border border-[#eadfce] bg-[#fffaf4] px-3 text-sm" />
      <button disabled={busy} className="h-11 w-full rounded-2xl bg-[#1f6b5c] text-sm font-semibold text-white">Dërgo kërkesën</button>
    </form>
  );
}

export function ChangeForm({ appointments }: { appointments: { id: string; label: string }[] }) {
  const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/portal/changes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointmentId: form.get("appointmentId"),
        requestedAt: new Date(String(form.get("requestedAt"))).toISOString(),
        reason: form.get("reason"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Kërkesa nuk u dërgua.");
    toast.success("Kërkesa e ndryshimit u dërgua.");
    router.refresh();
  }
  if (appointments.length === 0) return null;
  return (
    <form onSubmit={submit} className="space-y-3 rounded-[28px] bg-white p-4 shadow-sm">
      <h2 className="font-semibold">Kërko ndryshim takimi</h2>
      <select name="appointmentId" className="h-11 w-full rounded-2xl border border-[#eadfce] bg-[#fffaf4] px-3 text-sm">
        {appointments.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <AlbanianDateTimeField name="requestedAt" required />
      <input name="reason" required minLength={3} placeholder="Arsyeja" className="h-11 w-full rounded-2xl border border-[#eadfce] bg-[#fffaf4] px-3 text-sm" />
      <button className="h-11 w-full rounded-2xl border border-[#1f6b5c] text-sm font-semibold text-[#1f6b5c]">Dërgo ndryshimin</button>
    </form>
  );
}

export function MessageForm() {
  const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/portal/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: form.get("body") }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Mesazhi nuk u dërgua.");
    formEl.reset();
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <textarea name="body" required minLength={2} rows={3} placeholder="Shkruaj klinikës" className="w-full rounded-2xl border border-[#eadfce] bg-white px-3 py-2 text-sm" />
      <button className="h-11 w-full rounded-2xl bg-[#1f6b5c] text-sm font-semibold text-white">Dërgo</button>
    </form>
  );
}

export function ProfileForm({ initial }: { initial: Record<string, string | boolean> }) {
  const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/portal/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: form.get("firstName"),
        lastName: form.get("lastName"),
        phone: form.get("phone"),
        email: form.get("email"),
        address: form.get("address"),
        city: form.get("city"),
        altContactName: form.get("altContactName"),
        altContactPhone: form.get("altContactPhone"),
        preferEmail: form.get("preferEmail") === "on",
        preferSms: form.get("preferSms") === "on",
        preferCall: form.get("preferCall") === "on",
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Të dhënat nuk u ruajtën.");
    toast.success("Të dhënat u përditësuan.");
    close();
    router.refresh();
  }
  const labels = [
    ["firstName", "Emri"],
    ["lastName", "Mbiemri"],
    ["phone", "Telefoni"],
    ["email", "Email"],
    ["city", "Qyteti"],
    ["address", "Adresa"],
    ["altContactName", "Kontakt alternativ"],
    ["altContactPhone", "Telefoni alternativ"],
  ] as const;
  return (
    <div className="rounded-[28px] bg-white p-4 shadow-sm">
      <PencilEdit
        canEdit
        title="Të dhënat e mia"
        view={(
          <div className="grid gap-2">
            {labels.map(([name, label]) => <ReadField key={name} label={label} value={String(initial[name] ?? "")} />)}
            <ReadField label="Komunikimi" value={[initial.preferCall ? "telefonatë" : "", initial.preferEmail ? "email" : "", initial.preferSms ? "SMS" : ""].filter(Boolean).join(", ")} />
          </div>
        )}
      >
        {(close) => (
          <form onSubmit={(event) => void submit(event, close)} className="space-y-2">
            {labels.map(([name, label]) => (
              <label key={name} className="block text-sm">
                {label}
                <input name={name} defaultValue={String(initial[name] ?? "")} className="mt-1 h-11 w-full rounded-2xl border border-[#eadfce] bg-[#fffaf4] px-3" />
              </label>
            ))}
            <label className="flex gap-2 text-sm"><input type="checkbox" name="preferEmail" defaultChecked={Boolean(initial.preferEmail)} /> Email</label>
            <label className="flex gap-2 text-sm"><input type="checkbox" name="preferSms" defaultChecked={Boolean(initial.preferSms)} /> SMS</label>
            <label className="flex gap-2 text-sm"><input type="checkbox" name="preferCall" defaultChecked={Boolean(initial.preferCall)} /> Telefonatë</label>
            <button className="h-11 w-full rounded-2xl bg-[#1f6b5c] text-sm font-semibold text-white">Ruaj</button>
            <button type="button" className="h-11 w-full rounded-2xl border text-sm" onClick={close}>Anulo</button>
          </form>
        )}
      </PencilEdit>
    </div>
  );
}

export function UploadForms({ patientId }: { patientId: string }) {
  const router = useRouter();
  async function upload(url: string, form: FormData) {
    const response = await fetch(url, { method: "POST", body: form });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Ngarkimi dështoi.");
    toast.success("U ngarkua.");
    router.refresh();
  }
  return (
    <div className="space-y-3">
      <form className="space-y-2 rounded-[28px] bg-white p-4 shadow-sm" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set("patientId", patientId);
        void upload("/api/portal/photos", form);
      }}>
        <p className="font-medium">Fotografi</p>
        <FileField name="file" accept="image/jpeg,image/png,image/webp" required />
        <button className="h-10 w-full rounded-2xl bg-[#1f6b5c] text-sm text-white">Ngarko fotografinë</button>
      </form>
      <form className="space-y-2 rounded-[28px] bg-white p-4 shadow-sm" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set("patientId", patientId);
        void upload("/api/portal/documents", form);
      }}>
        <p className="font-medium">Dokument</p>
        <input name="title" required minLength={2} placeholder="Titulli" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
        <FileField name="file" accept="image/jpeg,image/png,image/webp,application/pdf" required />
        <button className="h-10 w-full rounded-2xl border border-[#1f6b5c] text-sm text-[#1f6b5c]">Ngarko dokumentin</button>
      </form>
    </div>
  );
}
