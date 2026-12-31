"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function AssistantForm({
  patients,
  canClinical,
  aiEnabled,
  providerConfigured,
}: {
  patients: { id: string; name: string }[];
  canClinical: boolean;
  aiEnabled: boolean;
  providerConfigured: boolean;
}) {
  const [output, setOutput] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: form.get("kind"),
        patientId: form.get("patientId") || undefined,
        text: form.get("text"),
        authorized: form.get("authorized") === "on",
        allowExternal: form.get("allowExternal") === "on",
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Asistenti nuk u përgjigj.");
    setOutput(data.output ?? "");
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-3 rounded-2xl border bg-card p-4">
        <select name="kind" className="h-9 w-full rounded-lg border bg-background px-3 text-sm" defaultValue={canClinical ? "SUMMARY" : "SEARCH"}>
          {canClinical && <option value="SUMMARY">Përmbledh historikun</option>}
          {canClinical && <option value="NOTES">Strukturo shënimet</option>}
          {canClinical && <option value="TRANSCRIPT">Transkripto diktimin</option>}
          {canClinical && <option value="REPORT">Përgatit draft raporti</option>}
          <option value="SEARCH">Kërko brenda aksesit</option>
        </select>
        <select name="patientId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
          <option value="">Pa kafshë të zgjedhur</option>
          {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
        </select>
        <textarea name="text" rows={5} className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Shënime, tekst i diktuar ose kërkim" />
        <p className="text-xs text-muted-foreground">Diktimi përpunohet vetëm pasi e autorizon. Pa ofrues të konfiguruar, teksti mbetet në klinikë dhe nuk transkriptohet nga zëri.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="authorized" required /> Autorizoj përpunimin e këtyre të dhënave</label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="allowExternal" disabled={!aiEnabled || !providerConfigured} />
          Lejo dërgimin te ofruesi i konfiguruar
        </label>
        <p className="text-xs text-muted-foreground">
          {aiEnabled && providerConfigured
            ? "Ofruesi dërgon të dhëna vetëm nëse e lejon këtë kërkesë."
            : "Pa konfigurim dhe autorizim, të dhënat mbeten në klinikë dhe përpunohen lokalisht."}
        </p>
        <Button type="submit">Krijo sugjerimin</Button>
      </form>
      {output && <pre className="whitespace-pre-wrap rounded-2xl bg-muted/50 p-4 text-sm">{output}</pre>}
    </div>
  );
}
