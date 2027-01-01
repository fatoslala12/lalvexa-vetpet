"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const roles = [
  ["VET", "Mjek veterinar"],
  ["VET_ASSISTANT", "Asistent"],
  ["RECEPTION", "Recepsion"],
  ["FINANCE", "Financë"],
  ["PHARMACIST", "Farmacist"],
  ["LAB_TECH", "Laborant"],
  ["CLINIC_DIRECTOR", "Drejtues"],
  ["CLINIC_ADMIN", "Administrator"],
] as const;

export function StaffForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const response = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.get("fullName"),
        email: form.get("email"),
        password: form.get("password"),
        role: form.get("role"),
        phone: form.get("phone") || undefined,
      }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      toast.error(data.error ?? "Stafi nuk u shtua.");
      return;
    }
    toast.success("Anëtari i stafit u shtua.");
    event.currentTarget.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="staff-name">Emri</Label>
        <Input id="staff-name" name="fullName" required minLength={2} className="h-10 bg-white" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="staff-email">Email</Label>
        <Input id="staff-email" name="email" type="email" required className="h-10 bg-white" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="staff-role">Roli</Label>
        <select id="staff-role" name="role" className="h-10 w-full rounded-lg border bg-white px-3 text-sm" defaultValue="VET">
          {roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="staff-phone">Telefoni</Label>
        <Input id="staff-phone" name="phone" className="h-10 bg-white" />
      </div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="staff-password">Fjalëkalimi fillestar</Label>
        <Input id="staff-password" name="password" type="password" required minLength={8} className="h-10 bg-white" />
      </div>
      <Button type="submit" disabled={pending} className="md:col-span-2">{pending ? "Duke shtuar…" : "Shto në staf"}</Button>
    </form>
  );
}
