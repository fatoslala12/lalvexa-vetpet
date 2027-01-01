"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const clinicFields = [
  ["name", "Emri"],
  ["slug", "Slug"],
  ["city", "Qyteti"],
  ["nipt", "NIPT"],
  ["address", "Adresa"],
  ["phone", "Telefoni"],
  ["email", "Email"],
] as const;

const adminFields = [
  ["adminName", "Administratori"],
  ["adminEmail", "Email i administratorit"],
] as const;

const statusLabel: Record<string, string> = {
  TRIAL: "Provë",
  ACTIVE: "Aktive",
  PAST_DUE: "E vonuar",
  CANCELLED: "E anuluar",
};

const fieldClass = "h-10 bg-white";

export function PlatformConsole({
  clinics,
}: {
  clinics: { id: string; name: string; status: string | null }[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const inactive = clinics.filter((clinic) => clinic.status !== "ACTIVE");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const response = await fetch("/api/platform/clinics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        slug: form.get("slug"),
        city: form.get("city"),
        address: form.get("address"),
        phone: form.get("phone"),
        email: form.get("email"),
        nipt: form.get("nipt"),
        adminName: form.get("adminName"),
        adminEmail: form.get("adminEmail"),
        adminPassword: form.get("adminPassword"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      toast.error(data.error ?? "Klinika nuk u krijua.");
      return;
    }
    toast.success("Klinika u krijua.");
    event.currentTarget.reset();
    router.refresh();
  }

  async function activate(id: string) {
    const response = await fetch(`/api/platform/clinics/${id}/subscription`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: "Klinikë", status: "ACTIVE", seats: 12 }),
    });
    if (!response.ok) {
      toast.error("Abonimi nuk u përditësua.");
      return;
    }
    toast.success("Abonimi u aktivizua.");
    router.refresh();
  }

  return (
    <div className="grid items-start gap-3 xl:grid-cols-[1.15fr_0.85fr]">
      <form onSubmit={onSubmit} className="surface-card space-y-4 p-4">
        <div>
          <h2 className="section-title">Klinikë e re</h2>
          <p className="mt-1 text-xs text-muted-foreground">Krijo klinikën dhe llogarinë e administratorit të saj.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {clinicFields.map(([name, label]) => (
            <div key={name} className={`space-y-1 ${name === "address" ? "md:col-span-2" : ""}`}>
              <Label htmlFor={name}>{label}</Label>
              <Input id={name} name={name} required={name !== "nipt"} className={fieldClass} />
            </div>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {adminFields.map(([name, label]) => (
            <div key={name} className="space-y-1">
              <Label htmlFor={name}>{label}</Label>
              <Input id={name} name={name} required className={fieldClass} />
            </div>
          ))}
          <div className="space-y-1 md:col-span-2">
            <Label htmlFor="adminPassword">Fjalëkalimi fillestar</Label>
            <Input id="adminPassword" name="adminPassword" type="password" minLength={8} required className={fieldClass} />
          </div>
        </div>
        <Button type="submit" disabled={pending} className="h-10 w-full rounded-xl">
          {pending ? "Duke krijuar…" : "Krijo klinikën"}
        </Button>
      </form>

      <section className="surface-card p-4">
        <h2 className="section-title">Abonimet</h2>
        <p className="mt-1 text-xs text-muted-foreground">Aktivizo një klinikë që ende nuk është aktive.</p>
        <div className="mt-3 space-y-2">
          {inactive.length === 0 && <p className="rounded-xl bg-[#f4f8f8] px-3 py-4 text-sm">Të gjitha klinikat e listuara janë aktive.</p>}
          {inactive.map((clinic) => (
            <div key={clinic.id} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2">
              <div>
                <p className="text-sm font-medium">{clinic.name}</p>
                <p className="text-xs text-muted-foreground">{clinic.status ? statusLabel[clinic.status] ?? clinic.status : "Pa abonim"}</p>
              </div>
              <Button type="button" size="sm" className="rounded-full" onClick={() => activate(clinic.id)}>Aktivizo</Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
