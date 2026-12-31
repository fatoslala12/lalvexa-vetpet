"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type VisitDraft = {
  id: string;
  status: "DRAFT" | "FINALIZED";
  vetId: string;
  visitType: string;
  complaint: string;
  anamnesis: string;
  preliminaryDiagnosis: string;
  diagnosis: string;
  treatment: string;
  recommendations: string;
  medicationsNote: string;
  physicalExam: string;
  clinicalFindings: string;
  soapSubjective: string;
  soapObjective: string;
  soapAssessment: string;
  soapPlan: string;
  weightKg: string;
  temperatureC: string;
  heartRate: string;
  respiratoryRate: string;
  nextCheckAt: string;
};

const fields: Array<[keyof VisitDraft, string, "input" | "area"]> = [
  ["visitType", "Lloji i vizitës", "input"],
  ["complaint", "Arsyeja e paraqitjes", "area"],
  ["anamnesis", "Anamneza", "area"],
  ["weightKg", "Pesha (kg)", "input"],
  ["temperatureC", "Temperatura (°C)", "input"],
  ["heartRate", "Frekuenca kardiake", "input"],
  ["respiratoryRate", "Frekuenca respiratore", "input"],
  ["physicalExam", "Ekzaminimi fizik", "area"],
  ["clinicalFindings", "Gjetjet klinike", "area"],
  ["preliminaryDiagnosis", "Diagnoza paraprake", "area"],
  ["diagnosis", "Diagnoza përfundimtare", "area"],
  ["treatment", "Plani i trajtimit", "area"],
  ["medicationsNote", "Medikamentet", "area"],
  ["recommendations", "Rekomandimet", "area"],
  ["nextCheckAt", "Kontrolli i radhës", "input"],
  ["soapSubjective", "SOAP · Subjective (Subjektive)", "area"],
  ["soapObjective", "SOAP · Objective (Objektive)", "area"],
  ["soapAssessment", "SOAP · Assessment (Vlerësimi)", "area"],
  ["soapPlan", "SOAP · Plan (Plani)", "area"],
];

export function VisitEditor({
  visit,
  vets,
  canEdit,
  canFinalize,
}: {
  visit: VisitDraft;
  vets: Array<{ id: string; name: string }>;
  canEdit: boolean;
  canFinalize: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(visit);
  const [savedAt, setSavedAt] = useState("");
  const timer = useRef<number | null>(null);
  const ready = useRef(false);
  const locked = visit.status === "FINALIZED" || !canEdit;

  useEffect(() => {
    if (locked) return;
    if (!ready.current) {
      ready.current = true;
      return;
    }
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void save(draft);
    }, 1200);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [draft, locked]);

  async function save(next: VisitDraft) {
    const response = await fetch(`/api/visits/${next.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vetId: next.vetId,
        visitType: next.visitType,
        complaint: next.complaint,
        anamnesis: next.anamnesis,
        preliminaryDiagnosis: next.preliminaryDiagnosis,
        diagnosis: next.diagnosis,
        treatment: next.treatment,
        recommendations: next.recommendations,
        medicationsNote: next.medicationsNote,
        physicalExam: next.physicalExam,
        clinicalFindings: next.clinicalFindings,
        soapSubjective: next.soapSubjective,
        soapObjective: next.soapObjective,
        soapAssessment: next.soapAssessment,
        soapPlan: next.soapPlan,
        weightKg: next.weightKg ? Number(next.weightKg) : null,
        temperatureC: next.temperatureC ? Number(next.temperatureC) : null,
        heartRate: next.heartRate ? Number(next.heartRate) : null,
        respiratoryRate: next.respiratoryRate ? Number(next.respiratoryRate) : null,
        nextCheckAt: next.nextCheckAt || null,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Drafti nuk u ruajt.");
      return;
    }
    setSavedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }));
  }

  async function finalize() {
    await save(draft);
    const response = await fetch(`/api/visits/${draft.id}/finalize`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Vizita nuk u finalizua.");
      return;
    }
    toast.success("Vizita u finalizua.");
    router.refresh();
  }

  async function addendum(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch(`/api/visits/${draft.id}/addenda`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: form.get("body") }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Shtesa nuk u ruajt.");
      return;
    }
    toast.success("Shtesa u dokumentua.");
    formEl.reset();
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {visit.status === "FINALIZED" ? "Finalizuar" : "Draft"}
          {savedAt ? ` · ruajtur automatikisht ${savedAt}` : ""}
        </p>
        {visit.status === "DRAFT" && canFinalize && <Button onClick={finalize}>Finalizo vizitën</Button>}
      </div>
      <div className="space-y-1">
        <Label>Veterineri përgjegjës</Label>
        <select
          disabled={locked}
          value={draft.vetId}
          onChange={(event) => setDraft((current) => ({ ...current, vetId: event.target.value }))}
          className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
        >
          {vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.name}</option>)}
        </select>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {fields.map(([key, label, kind]) => (
          <div key={key} className={kind === "area" ? "space-y-1 md:col-span-2" : "space-y-1"}>
            <Label>{label}</Label>
            {kind === "area" ? (
              <Textarea
                disabled={locked}
                value={draft[key]}
                onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
              />
            ) : (
              <Input
                disabled={locked}
                type={key === "nextCheckAt" ? "date" : "text"}
                value={draft[key]}
                onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
              />
            )}
          </div>
        ))}
      </div>
      {visit.status === "FINALIZED" && canFinalize && (
        <form onSubmit={addendum} className="space-y-2 rounded-2xl border bg-card p-4">
          <Label>Shtesë e dokumentuar</Label>
          <Textarea name="body" required minLength={5} placeholder="Korrigjimi ruhet si shtesë, pa ndryshuar tekstin e finalizuar." />
          <Button type="submit">Ruaj shtesën</Button>
        </form>
      )}
    </div>
  );
}
