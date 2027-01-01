"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil } from "lucide-react";
import { ReadField } from "@/components/pencil-edit";
import { AlbanianDateField } from "@/components/albanian-date-field";
import { formatAlbanianDateInput } from "@/lib/albanian-date";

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

const sections = [
  { id: "permbledhje", label: "Përmbledhje", fields: [["visitType", "Lloji i vizitës", "input"], ["complaint", "Arsyeja e paraqitjes", "area"]] },
  { id: "anamneza", label: "Anamneza", fields: [["anamnesis", "Anamneza", "area"]] },
  { id: "parametrat", label: "Parametrat jetësorë", fields: [["weightKg", "Pesha (kg)", "input"], ["temperatureC", "Temperatura (°C)", "input"], ["heartRate", "Frekuenca kardiake", "input"], ["respiratoryRate", "Frekuenca respiratore", "input"]] },
  { id: "ekzaminimi", label: "Ekzaminimi", fields: [["physicalExam", "Ekzaminimi fizik", "area"], ["clinicalFindings", "Gjetjet klinike", "area"]] },
  { id: "diagnoza", label: "Diagnoza", fields: [["preliminaryDiagnosis", "Diagnoza paraprake", "area"], ["diagnosis", "Diagnoza përfundimtare", "area"]] },
  { id: "soap", label: "SOAP", fields: [["soapSubjective", "SOAP · Subjektive", "area"], ["soapObjective", "SOAP · Objektive", "area"], ["soapAssessment", "SOAP · Vlerësimi", "area"], ["soapPlan", "SOAP · Plani", "area"]] },
  { id: "trajtimi", label: "Trajtimi", fields: [["treatment", "Plani i trajtimit", "area"], ["recommendations", "Rekomandimet", "area"], ["nextCheckAt", "Kontrolli i radhës", "input"]] },
  { id: "medikamentet", label: "Medikamentet", fields: [["medicationsNote", "Medikamentet", "area"]] },
] as const;

export function VisitEditor({
  visit,
  vets,
  canEdit,
  canFinalize,
  chartHref,
  reportHref,
  side,
  extras,
}: {
  visit: VisitDraft;
  vets: Array<{ id: string; name: string }>;
  canEdit: boolean;
  canFinalize: boolean;
  chartHref: string;
  reportHref?: string;
  side: ReactNode;
  extras: ReactNode;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(visit);
  const [section, setSection] = useState("permbledhje");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [savedAt, setSavedAt] = useState("");
  const [dirty, setDirty] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const timer = useRef<number | null>(null);
  const ready = useRef(false);
  const locked = visit.status === "FINALIZED" || !canEdit || !editing;
  const active = useMemo(() => sections.find((item) => item.id === section) ?? sections[0], [section]);

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  useEffect(() => {
    if (locked) return;
    if (!ready.current) {
      ready.current = true;
      return;
    }
    setDirty(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void save(draft);
    }, 1200);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [draft, locked]);

  async function save(next: VisitDraft) {
    setSaveState("saving");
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
      setSaveState("failed");
      toast.error(data.error ?? "Ruajtja dështoi.");
      return false;
    }
    setDirty(false);
    setSaveState("saved");
    setSavedAt(new Date().toLocaleTimeString("sq-AL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Tirane" }));
    return true;
  }

  async function finalize() {
    const ok = await save(draft);
    if (!ok) return;
    const response = await fetch(`/api/visits/${draft.id}/finalize`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Vizita nuk u finalizua.");
      return;
    }
    toast.success("Vizita u finalizua.");
    setConfirmOpen(false);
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

  const statusText = visit.status === "FINALIZED"
    ? "Finalizuar"
    : saveState === "saving"
      ? "Duke ruajtur…"
      : saveState === "failed"
        ? "Ruajtja dështoi — provo përsëri"
        : savedAt
          ? `U ruajt në orën ${savedAt}`
          : dirty
            ? "Ndryshime të paruajtura"
            : "Në përgatitje";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[200px_minmax(0,1fr)_280px]">
        <nav className="flex gap-2 overflow-auto xl:block xl:space-y-1">
          {sections.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`shrink-0 rounded-lg px-3 py-2 text-left text-sm xl:w-full ${section === item.id ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted"}`}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="surface-card space-y-4 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {visit.status === "FINALIZED"
                ? "Vizita është e finalizuar. Korrigjimet bëhen me shtesa."
                : editing
                  ? "Po ndryshon këtë seksion."
                  : "Të dhënat shfaqen të mbyllura. Lapsi i hap për ndryshim."}
            </p>
            {visit.status === "DRAFT" && canEdit && !editing && (
              <button type="button" className="pencil-button" aria-label="Ndrysho vizitën" onClick={() => setEditing(true)}>
                <Pencil className="size-4" />
              </button>
            )}
            {editing && (
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>Mbyll ndryshimin</Button>
            )}
          </div>
          {locked ? (
            <div className="grid gap-2 md:grid-cols-2">
              <ReadField label="Veterineri përgjegjës" value={vets.find((vet) => vet.id === draft.vetId)?.name ?? ""} />
              {active.fields.map(([key, label, kind]) => (
                <div key={key} className={kind === "area" ? "md:col-span-2" : ""}>
                  <ReadField label={label} value={key === "nextCheckAt" ? formatAlbanianDateInput(draft[key]) : draft[key]} />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <Label>Veterineri përgjegjës</Label>
                <select
                  value={draft.vetId}
                  onChange={(event) => setDraft((current) => ({ ...current, vetId: event.target.value }))}
                  className="h-10 w-full rounded-lg border bg-background px-3 text-sm"
                >
                  {vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.name}</option>)}
                </select>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {active.fields.map(([key, label, kind]) => (
                  <div key={key} className={kind === "area" ? "space-y-1 md:col-span-2" : "space-y-1"}>
                    <Label>{label}</Label>
                    {kind === "area" ? (
                      <Textarea
                        value={draft[key]}
                        onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
                      />
                    ) : key === "nextCheckAt" ? (
                      <AlbanianDateField
                        name="nextCheckAt"
                        defaultValue={draft.nextCheckAt.slice(0, 10)}
                        onValueChange={(value) => setDraft((current) => ({ ...current, nextCheckAt: value }))}
                      />
                    ) : (
                      <Input
                        value={draft[key]}
                        onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
                      />
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <aside className="space-y-3">{side}</aside>
      </div>

      <div className="sticky bottom-20 z-20 flex flex-wrap items-center gap-2 rounded-xl border bg-background/95 p-3 lg:bottom-4">
        <p className={`mr-auto text-sm ${saveState === "failed" ? "text-destructive" : "text-muted-foreground"}`}>{statusText}</p>
        {visit.status === "DRAFT" && canEdit && <Button type="button" variant="outline" onClick={() => void save(draft)}>Ruaj skicën</Button>}
        {saveState === "failed" && <Button type="button" variant="outline" onClick={() => void save(draft)}>Provo përsëri</Button>}
        <a className="inline-flex h-8 items-center rounded-lg border px-3 text-sm" href={chartHref}>Hap kartelën</a>
        {reportHref && <a className="inline-flex h-8 items-center rounded-lg border px-3 text-sm" href={reportHref}>Printo ose shkarko</a>}
        {visit.status === "DRAFT" && canFinalize && <Button type="button" onClick={() => setConfirmOpen(true)}>Finalizo vizitën</Button>}
      </div>

      {extras}

      {visit.status === "FINALIZED" && canFinalize && (
        <form onSubmit={addendum} className="space-y-2 rounded-xl border bg-card p-4">
          <Label>Shtesë e dokumentuar</Label>
          <Textarea name="body" required minLength={5} placeholder="Korrigjimi ruhet si shtesë, pa ndryshuar tekstin e finalizuar." />
          <Button type="submit">Ruaj shtesën</Button>
        </form>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finalizo vizitën</DialogTitle>
            <DialogDescription>Pas finalizimit, teksti klinik nuk ndryshohet. Korrigjimet bëhen me shtesa.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>Anulo</Button>
            <Button type="button" onClick={() => void finalize()}>Konfirmo finalizimin</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
