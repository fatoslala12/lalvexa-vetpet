"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function InviteForm({ token }: { token: string }) {
  const router = useRouter();
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) {
      toast.error("Fjalëkalimet nuk përputhen.");
      return;
    }
    const response = await fetch("/api/public/invite/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Ftesa nuk u pranua.");
      return;
    }
    setDone(true);
    router.push("/");
  }

  if (done) return <p className="text-sm">Llogaria u krijua. Hyr me email-in e ftesës.</p>;

  return (
    <form onSubmit={submit} className="space-y-3">
      <input name="password" type="password" minLength={8} required placeholder="Fjalëkalimi" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <input name="confirm" type="password" minLength={8} required placeholder="Përsërit fjalëkalimin" className="h-11 w-full rounded-2xl border border-[#eadfce] px-3 text-sm" />
      <button className="h-11 w-full rounded-2xl bg-[#1f6b5c] text-sm font-semibold text-white">Aktivizo portalin</button>
    </form>
  );
}
