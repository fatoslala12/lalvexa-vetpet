"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PencilEdit, ReadField } from "@/components/pencil-edit";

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
  bookingEnabled: boolean;
  bookingAutoConfirm: boolean;
  notifyPush: boolean;
  whatsappEnabled: boolean;
  aiEnabled: boolean;
  slug: string;
};

const textFields = [
  ["name", "Emri"],
  ["nipt", "NIPT"],
  ["city", "Qyteti"],
  ["address", "Adresa"],
  ["phone", "Telefoni"],
  ["email", "Email"],
  ["workingHours", "Orari i punës"],
] as const;

const toggles = [
  ["notifyEmail", "Njoftime me email"],
  ["notifySms", "Njoftime me SMS"],
  ["notifyAppointments", "Njoftime për takimet"],
  ["petShopEnabled", "Aktivizo Pet Shop dhe POS"],
  ["bookingEnabled", "Rezervim publik i hapur"],
  ["bookingAutoConfirm", "Konfirmo automatikisht rezervimet e pronarëve të regjistruar"],
  ["notifyPush", "Njoftime push"],
  ["whatsappEnabled", "Përgatit njoftime WhatsApp"],
  ["aiEnabled", "Lejo asistentin të dërgojë të dhëna te ofruesi i konfiguruar, vetëm me autorizim për çdo kërkesë"],
] as const;

export function ClinicSettingsForm({ clinic, canEdit }: { clinic: ClinicForm; canEdit: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState(clinic);
  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");

  async function save(event: React.FormEvent, close: () => void) {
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
    close();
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
      <section className="surface-card p-4">
        <PencilEdit
          canEdit={canEdit}
          title="Konfigurimi i klinikës"
          view={(
            <div className="space-y-3">
              <div className="grid gap-2 md:grid-cols-2">
                {textFields.map(([key, label]) => <ReadField key={key} label={label} value={form[key]} />)}
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {toggles.map(([key, label]) => <ReadField key={key} label={label} value={form[key] ? "Po" : "Jo"} />)}
              </div>
              <p className="text-sm text-muted-foreground">Faqja publike: /rezervo/{form.slug}</p>
            </div>
          )}
        >
          {(close) => (
            <form onSubmit={(event) => void save(event, close)} className="grid gap-3 md:grid-cols-2">
              {textFields.map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <Label htmlFor={key}>{label}</Label>
                  <Input
                    id={key}
                    value={form[key]}
                    onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                  />
                </div>
              ))}
              {toggles.map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm md:col-span-2">
                  <input type="checkbox" checked={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.checked }))} />
                  {label}
                </label>
              ))}
              <p className="text-sm text-muted-foreground md:col-span-2">Faqja publike: /rezervo/{form.slug}</p>
              <div className="flex gap-2 md:col-span-2">
                <Button type="submit">Ruaj konfigurimin</Button>
                <Button type="button" variant="outline" onClick={() => { setForm(clinic); close(); }}>Anulo</Button>
              </div>
            </form>
          )}
        </PencilEdit>
      </section>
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
