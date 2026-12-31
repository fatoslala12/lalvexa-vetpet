"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PlatformConsole() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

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
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
        <p className="text-sm font-medium md:col-span-2">Klinikë e re</p>
        {[
          ["name", "Emri"],
          ["slug", "Slug"],
          ["city", "Qyteti"],
          ["address", "Adresa"],
          ["phone", "Telefoni"],
          ["email", "Email"],
          ["nipt", "NIPT"],
          ["adminName", "Administratori"],
          ["adminEmail", "Email i administratorit"],
        ].map(([name, label]) => (
          <div key={name} className="space-y-1">
            <Label htmlFor={name}>{label}</Label>
            <Input id={name} name={name} required={name !== "nipt"} />
          </div>
        ))}
        <div className="space-y-1">
          <Label htmlFor="adminPassword">Fjalëkalimi fillestar</Label>
          <Input id="adminPassword" name="adminPassword" type="password" minLength={8} required />
        </div>
        <Button type="submit" disabled={pending} className="md:col-span-2">
          {pending ? "Duke krijuar…" : "Krijo klinikën"}
        </Button>
      </form>
      <ActivateHint onActivate={activate} />
    </div>
  );
}

function ActivateHint({ onActivate }: { onActivate: (id: string) => void }) {
  const [id, setId] = useState("");
  return (
    <div className="flex flex-col gap-2 rounded-2xl border bg-card p-4 md:flex-row">
      <Input value={id} onChange={(event) => setId(event.target.value)} placeholder="ID e klinikës për të aktivizuar abonimin" />
      <Button type="button" variant="outline" onClick={() => id && onActivate(id)}>Aktivizo abonimin</Button>
    </div>
  );
}
