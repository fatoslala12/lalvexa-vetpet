"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function InviteButton({ clientId }: { clientId: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="outline"
      onClick={async () => {
        const response = await fetch("/api/portal/invites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) return toast.error(data.error ?? "Ftesa nuk u krijua.");
        toast.success(`Ftesa u krijua: ${data.link}`);
        router.refresh();
      }}
    >
      Fto në portal
    </Button>
  );
}

export function StaffMessageForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const response = await fetch(`/api/clients/${clientId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: form.get("body") }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) return toast.error(data.error ?? "Mesazhi nuk u dërgua.");
        formEl.reset();
        router.refresh();
      }}
    >
      <textarea name="body" required minLength={2} rows={3} className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Mesazh për pronarin" />
      <Button type="submit">Dërgo mesazhin</Button>
    </form>
  );
}

export function QueueActions({ id, kind }: { id: string; kind: "booking" | "change" }) {
  const router = useRouter();
  async function act(action: string) {
    const url = kind === "booking" ? `/api/booking-requests/${id}` : `/api/appointment-changes/${id}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Veprimi dështoi.");
    toast.success("U ruajt.");
    router.refresh();
  }
  return (
    <div className="flex gap-2">
      <Button type="button" size="sm" onClick={() => act(kind === "booking" ? "confirm" : "accept")}>
        {kind === "booking" ? "Konfirmo" : "Prano"}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => act("decline")}>Refuzo</Button>
    </div>
  );
}
