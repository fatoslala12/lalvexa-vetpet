"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ClinicForm = {
  name: string;
  nipt: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  workingHours: string;
  notifyEmail: boolean;
  notifySms: boolean;
  notifyAppointments: boolean;
  petShopEnabled: boolean;
};

export function ClinicSettingsForm({ clinic, canEdit }: { clinic: ClinicForm; canEdit: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState(clinic);
  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/clinic", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Cilësimet nuk u ruajtën.");
      return;
    }
    toast.success("Konfigurimi i klinikës u ruajt.");
    router.refresh();
  }

  async function addBranch(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: branchName, address: branchAddress }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Dega nuk u shtua.");
      return;
    }
    toast.success("Dega u shtua.");
    setBranchName("");
    setBranchAddress("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
        {[
          ["name", "Emri"],
          ["nipt", "NIPT"],
          ["city", "Qyteti"],
          ["address", "Adresa"],
          ["phone", "Telefoni"],
          ["email", "Email"],
          ["workingHours", "Orari i punës"],
        ].map(([key, label]) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={key}>{label}</Label>
            <Input
              id={key}
              value={form[key as keyof ClinicForm] as string}
              disabled={!canEdit}
              onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
            />
          </div>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.notifyEmail} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, notifyEmail: event.target.checked }))} />
          Njoftime me email
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.notifySms} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, notifySms: event.target.checked }))} />
          Njoftime me SMS
        </label>
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" checked={form.notifyAppointments} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, notifyAppointments: event.target.checked }))} />
          Njoftime për takimet
        </label>
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" checked={form.petShopEnabled} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, petShopEnabled: event.target.checked }))} />
          Aktivizo Pet Shop dhe POS
        </label>
        {canEdit && <Button type="submit" className="md:col-span-2">Ruaj konfigurimin</Button>}
      </form>
      {canEdit && (
        <form onSubmit={addBranch} className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="branchName">Degë e re</Label>
            <Input id="branchName" value={branchName} onChange={(event) => setBranchName(event.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="branchAddress">Adresa e degës</Label>
            <Input id="branchAddress" value={branchAddress} onChange={(event) => setBranchAddress(event.target.value)} required />
          </div>
          <Button type="submit" className="md:col-span-2">Shto degën</Button>
        </form>
      )}
    </div>
  );
}
