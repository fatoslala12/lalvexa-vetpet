"use client";

import { useState } from "react";
import { toast } from "sonner";

export function PublicBookingForm({
  slug,
  branches,
  services,
  autoConfirm,
}: {
  slug: string;
  branches: { id: string; name: string }[];
  services: { id: string; name: string }[];
  autoConfirm: boolean;
}) {
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/public/booking/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ownerName: form.get("ownerName"),
        phone: form.get("phone"),
        email: form.get("email"),
        petName: form.get("petName"),
        branchId: form.get("branchId") || undefined,
        serviceId: form.get("serviceId") || undefined,
        preferredAt: new Date(String(form.get("preferredAt"))).toISOString(),
        reason: form.get("reason"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Rezervimi nuk u dërgua.");
      return;
    }
    setMessage(data.message ?? "Kërkesa u dërgua.");
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-[28px] bg-white p-4 shadow-sm">
      <p className="text-sm text-[#5d6b64]">
        {autoConfirm
          ? "Nëse kafsha është e regjistruar me këtë email, takimi konfirmohet automatikisht. Përndryshe klinika e konfirmon."
          : "Rezervimi dërgohet si kërkesë dhe klinika e konfirmon."}
      </p>
      <input name="ownerName" required placeholder="Emri i pronarit" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <input name="phone" required placeholder="Telefoni" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <input name="email" type="email" placeholder="Email" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <input name="petName" required placeholder="Emri i kafshës" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <select name="branchId" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm">
        <option value="">Dega</option>
        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select>
      <select name="serviceId" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm">
        <option value="">Shërbimi</option>
        {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
      </select>
      <input name="preferredAt" type="datetime-local" required className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <input name="reason" required minLength={3} placeholder="Arsyeja" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <button className="h-11 w-full rounded-2xl bg-[#1f6b5c] text-sm font-semibold text-white">Dërgo rezervimin</button>
      {message && <p className="text-sm text-[#1f6b5c]">{message}</p>}
    </form>
  );
}
