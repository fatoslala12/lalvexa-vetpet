"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlbanianDateTimeField } from "@/components/albanian-date-field";
import { Textarea } from "@/components/ui/textarea";

async function send(url: string, body: unknown, method = "POST") {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}

export function SurgeryForm({
  patients,
  surgeons,
  team,
  rooms,
}: {
  patients: Array<{ id: string; name: string }>;
  surgeons: Array<{ id: string; name: string }>;
  team: Array<{ id: string; name: string }>;
  rooms: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send("/api/surgeries", {
          patientId: form.get("patientId"),
          surgeonId: form.get("surgeonId"),
          roomId: form.get("roomId") || undefined,
          procedureName: form.get("procedureName"),
          plannedAt: new Date(String(form.get("plannedAt"))).toISOString(),
          team: form.get("assistantId") ? [{ userId: form.get("assistantId"), duty: "Asistent" }] : [],
        });
        if (!result.ok) return toast.error(result.data.error ?? "Ndërhyrja nuk u planifikua.");
        toast.success("Ndërhyrja u planifikua.");
        router.push(`/kirurgjia/${result.data.surgery.id}`);
      }}
    >
      <select name="patientId" className="h-9 rounded-lg border bg-background px-3 text-sm">{patients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <Input name="procedureName" required placeholder="Ndërhyrja" />
      <select name="surgeonId" className="h-9 rounded-lg border bg-background px-3 text-sm">{surgeons.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <select name="assistantId" className="h-9 rounded-lg border bg-background px-3 text-sm">
        <option value="">Pa asistent</option>
        {team.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <select name="roomId" className="h-9 rounded-lg border bg-background px-3 text-sm">
        <option value="">Pa sallë</option>
        {rooms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <AlbanianDateTimeField name="plannedAt" required />
      <Button type="submit" className="md:col-span-2">Planifiko ndërhyrjen</Button>
    </form>
  );
}

export function SurgeryEditor({
  surgery,
}: {
  surgery: {
    id: string;
    status: string;
    preopAssessment: string;
    checklistIdentity: boolean;
    checklistProcedure: boolean;
    checklistConsent: boolean;
    checklistAnesthesia: boolean;
    checklistEquipment: boolean;
    ownerConsentName: string;
    anesthesiaNotes: string;
    operativeReport: string;
    postopMonitoring: string;
    dischargeAdvice: string;
  };
}) {
  const router = useRouter();
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send(`/api/surgeries/${surgery.id}`, {
          status: form.get("status"),
          preopAssessment: form.get("preopAssessment"),
          checklistIdentity: form.get("checklistIdentity") === "on",
          checklistProcedure: form.get("checklistProcedure") === "on",
          checklistConsent: form.get("checklistConsent") === "on",
          checklistAnesthesia: form.get("checklistAnesthesia") === "on",
          checklistEquipment: form.get("checklistEquipment") === "on",
          ownerConsentName: form.get("ownerConsentName"),
          anesthesiaNotes: form.get("anesthesiaNotes"),
          operativeReport: form.get("operativeReport"),
          postopMonitoring: form.get("postopMonitoring"),
          dischargeAdvice: form.get("dischargeAdvice"),
        }, "PATCH");
        if (!result.ok) return toast.error(result.data.error ?? "Dokumentimi nuk u ruajt.");
        toast.success("Kirurgjia u ruajt.");
        router.refresh();
      }}
    >
      <select name="status" defaultValue={surgery.status} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
        <option value="PLANNED">E planifikuar</option>
        <option value="PREOP">Para operacionit</option>
        <option value="IN_PROGRESS">Në ndërhyrje</option>
        <option value="RECOVERY">Në rikuperim</option>
        <option value="COMPLETED">E përfunduar</option>
        <option value="CANCELLED">E anuluar</option>
      </select>
      <Textarea name="preopAssessment" defaultValue={surgery.preopAssessment} placeholder="Vlerësimi para operacionit" />
      <div className="grid gap-2 text-sm md:grid-cols-2">
        <label><input type="checkbox" name="checklistIdentity" defaultChecked={surgery.checklistIdentity} /> Identiteti i kafshës</label>
        <label><input type="checkbox" name="checklistProcedure" defaultChecked={surgery.checklistProcedure} /> Ndërhyrja e konfirmuar</label>
        <label><input type="checkbox" name="checklistConsent" defaultChecked={surgery.checklistConsent} /> Pëlqimi i kontrolluar</label>
        <label><input type="checkbox" name="checklistAnesthesia" defaultChecked={surgery.checklistAnesthesia} /> Anestezia e kontrolluar</label>
        <label><input type="checkbox" name="checklistEquipment" defaultChecked={surgery.checklistEquipment} /> Pajisjet gati</label>
      </div>
      <Input name="ownerConsentName" defaultValue={surgery.ownerConsentName} placeholder="Emri i pronarit që jep pëlqimin" />
      <Textarea name="anesthesiaNotes" defaultValue={surgery.anesthesiaNotes} placeholder="Dokumentimi i anestezisë" />
      <Textarea name="operativeReport" defaultValue={surgery.operativeReport} placeholder="Raporti operator" />
      <Textarea name="postopMonitoring" defaultValue={surgery.postopMonitoring} placeholder="Monitorimi pas operacionit" />
      <Textarea name="dischargeAdvice" defaultValue={surgery.dischargeAdvice} placeholder="Rekomandimet pas daljes" />
      <Button type="submit">Ruaj dokumentimin</Button>
    </form>
  );
}

export function CageForm({ rooms }: { rooms: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/cages", { name: form.get("name"), roomId: form.get("roomId") || undefined, capacity: Number(form.get("capacity") || 1) });
        if (!result.ok) return toast.error(result.data.error ?? "Kafazi nuk u ruajt.");
        formEl.reset();
        router.refresh();
      }}
    >
      <Input name="name" required placeholder="Kafazi" />
      <select name="roomId" className="h-9 rounded-lg border bg-background px-3 text-sm">{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select>
      <Input name="capacity" type="number" defaultValue={1} />
      <Button type="submit">Shto kafaz</Button>
    </form>
  );
}

export function AdmitForm({ patients, cages }: { patients: Array<{ id: string; name: string }>; cages: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send("/api/hospitalizations", { patientId: form.get("patientId"), cageId: form.get("cageId") || undefined, reason: form.get("reason") });
        if (!result.ok) return toast.error(result.data.error ?? "Pranimi nuk u krye.");
        toast.success("Kafsha u pranua.");
        router.refresh();
      }}
    >
      <select name="patientId" className="h-9 rounded-lg border bg-background px-3 text-sm">{patients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <select name="cageId" className="h-9 rounded-lg border bg-background px-3 text-sm">
        <option value="">Pa kafaz</option>
        {cages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <Input name="reason" required placeholder="Arsyeja e pranimit" />
      <Button type="submit" className="md:col-span-3">Prano në stacionar</Button>
    </form>
  );
}

export function HospitalBoard({
  stays,
}: {
  stays: Array<{ id: string; status: string; patient: string; reason: string; cage: string }>;
}) {
  const router = useRouter();
  const columns = [
    ["ADMITTED", "Pranuar"],
    ["MONITORING", "Nën monitorim"],
    ["TREATMENT", "Në trajtim"],
    ["RECOVERY", "Në rikuperim"],
    ["READY_DISCHARGE", "Gati për dalje"],
    ["DISCHARGED", "Dalë nga klinika"],
  ] as const;
  return (
    <div className="grid gap-3 overflow-x-auto md:grid-cols-2 xl:grid-cols-6">
      {columns.map(([status, label]) => (
        <section key={status} className="rounded-2xl bg-muted/40 p-3">
          <h2 className="mb-2 text-sm font-medium">{label}</h2>
          <div className="space-y-2">
            {stays.filter((stay) => stay.status === status).map((stay) => (
              <article key={stay.id} className="rounded-xl bg-card p-3 text-sm shadow-sm">
                <a href={`/hospitalizimi/${stay.id}`} className="font-medium text-primary">{stay.patient}</a>
                <p className="text-xs text-muted-foreground">{stay.reason} · {stay.cage}</p>
                {status !== "DISCHARGED" && (
                  <select
                    className="mt-2 h-8 w-full rounded-lg border bg-background px-2 text-xs"
                    defaultValue={stay.status}
                    onChange={async (event) => {
                      const result = await send(`/api/hospitalizations/${stay.id}`, { status: event.target.value }, "PATCH");
                      if (!result.ok) toast.error(result.data.error ?? "Lëvizja nuk u krye.");
                      else router.refresh();
                    }}
                  >
                    {columns.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                  </select>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function TaskDoneButton({ stayId, taskId }: { stayId: string; taskId: string }) {
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={async () => {
        const result = await send(`/api/hospitalizations/${stayId}/care`, { kind: "taskDone", taskId });
        if (!result.ok) toast.error(result.data.error ?? "Detyra nuk u mbyll.");
        else router.refresh();
      }}
    >
      Shëno të kryer
    </Button>
  );
}

export function HospitalCareForm({
  stayId,
  staff,
  plans,
}: {
  stayId: string;
  staff: Array<{ id: string; name: string }>;
  plans: Array<{ id: string; medication: string }>;
}) {
  const router = useRouter();
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <form className="space-y-2 rounded-2xl border p-3" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send(`/api/hospitalizations/${stayId}/care`, { kind: "task", title: form.get("title"), assigneeId: form.get("assigneeId") || undefined });
        if (!result.ok) return toast.error(result.data.error ?? "Detyra nuk u ruajt.");
        router.refresh();
      }}>
        <Input name="title" required placeholder="Detyra" />
        <select name="assigneeId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm">{staff.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <Button type="submit">Shto detyrë</Button>
      </form>
      <form className="space-y-2 rounded-2xl border p-3" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send(`/api/hospitalizations/${stayId}/care`, { kind: "plan", medication: form.get("medication"), dose: form.get("dose"), schedule: form.get("schedule") });
        if (!result.ok) return toast.error(result.data.error ?? "Trajtimi nuk u planifikua.");
        router.refresh();
      }}>
        <Input name="medication" required placeholder="Medikamenti" />
        <Input name="dose" required placeholder="Doza e vendosur nga veterineri" />
        <Input name="schedule" required placeholder="Orari" />
        <Button type="submit">Planifiko trajtimin</Button>
      </form>
      <form className="space-y-2 rounded-2xl border p-3" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send(`/api/hospitalizations/${stayId}/care`, {
          kind: "administration",
          planId: form.get("planId") || undefined,
          medication: form.get("medication"),
          quantity: Number(form.get("quantity")),
          unit: form.get("unit"),
        });
        if (!result.ok) return toast.error(result.data.error ?? "Administrimi nuk u regjistrua.");
        toast.success("Administrimi u regjistrua me personin, sasinë dhe kohën.");
        router.refresh();
      }}>
        <select name="planId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
          <option value="">Pa plan</option>
          {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.medication}</option>)}
        </select>
        <Input name="medication" required placeholder="Medikamenti i administruar" />
        <Input name="quantity" type="number" step="0.1" required placeholder="Sasia" />
        <Input name="unit" defaultValue="ml" />
        <Button type="submit">Regjistro administrimin</Button>
      </form>
    </div>
  );
}

export function LabForms({
  patients,
  tests,
  canConfigure,
}: {
  patients: Array<{ id: string; name: string }>;
  tests: Array<{ id: string; name: string }>;
  canConfigure: boolean;
}) {
  const router = useRouter();
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <form className="grid gap-2 rounded-2xl border p-4" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send("/api/lab/orders", { patientId: form.get("patientId"), testId: form.get("testId") });
        if (!result.ok) return toast.error(result.data.error ?? "Kërkesa nuk u ruajt.");
        router.refresh();
      }}>
        <select name="patientId" className="h-9 rounded-lg border bg-background px-3 text-sm">{patients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select name="testId" className="h-9 rounded-lg border bg-background px-3 text-sm">{tests.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <Button type="submit">Kërko analizë</Button>
      </form>
      {canConfigure && <form className="grid gap-2 rounded-2xl border p-4 md:grid-cols-2" onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/lab/tests", {
          name: form.get("name"),
          category: form.get("category"),
          unit: form.get("unit"),
          species: form.get("species"),
          low: form.get("low") ? Number(form.get("low")) : undefined,
          high: form.get("high") ? Number(form.get("high")) : undefined,
        });
        if (!result.ok) return toast.error(result.data.error ?? "Analiza nuk u konfigurua.");
        formEl.reset();
        router.refresh();
      }}>
        <Input name="name" required placeholder="Analiza" />
        <select name="category" className="h-9 rounded-lg border bg-background px-3 text-sm">
          <option value="HEMATOLOGY">Hematologji</option>
          <option value="BIOCHEMISTRY">Biokimi</option>
          <option value="URINE">Urinë</option>
          <option value="MICROBIOLOGY">Mikrobiologji</option>
          <option value="CUSTOM">E konfigurueshme</option>
        </select>
        <Input name="unit" defaultValue="g/dL" />
        <select name="species" className="h-9 rounded-lg border bg-background px-3 text-sm">
          <option value="DOG">Qen</option>
          <option value="CAT">Mace</option>
          <option value="BIRD">Zog</option>
          <option value="RABBIT">Lepur</option>
          <option value="HORSE">Kalë</option>
          <option value="EXOTIC">Ekzotike</option>
          <option value="OTHER">Tjetër</option>
        </select>
        <Input name="low" type="number" step="0.01" placeholder="Min" />
        <Input name="high" type="number" step="0.01" placeholder="Max" />
        <Button type="submit" className="md:col-span-2">Konfiguro analizën</Button>
      </form>}
    </div>
  );
}

export function LabOrderActions({
  orderId,
  status,
  unit,
  canCollect,
  canResult,
  canApprove,
}: {
  orderId: string;
  status: string;
  unit: string;
  canCollect: boolean;
  canResult: boolean;
  canApprove: boolean;
}) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap gap-2">
      {status === "REQUESTED" && canCollect && <Button size="sm" variant="outline" onClick={async () => {
        const result = await send(`/api/lab/orders/${orderId}`, { action: "collect" }, "PATCH");
        if (!result.ok) toast.error(result.data.error ?? "Mostra nuk u regjistrua.");
        else router.refresh();
      }}>Merr mostrën</Button>}
      {(status === "COLLECTED" || status === "RESULTED") && canResult && (
        <form className="flex flex-wrap gap-2" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await send(`/api/lab/orders/${orderId}`, {
            action: "result",
            results: [{ analyte: form.get("analyte"), value: form.get("value"), unit: form.get("unit") || unit }],
          }, "PATCH");
          if (!result.ok) toast.error(result.data.error ?? "Rezultati nuk u ruajt.");
          else router.refresh();
        }}>
          <Input name="analyte" required placeholder="Parametri" className="h-8 w-32" />
          <Input name="value" required placeholder="Vlera" className="h-8 w-24" />
          <Input name="unit" defaultValue={unit} className="h-8 w-20" />
          <Button size="sm" type="submit">Ruaj rezultatin</Button>
        </form>
      )}
      {status === "RESULTED" && canApprove && <Button size="sm" onClick={async () => {
        const result = await send(`/api/lab/orders/${orderId}`, { action: "approve" }, "PATCH");
        if (!result.ok) toast.error(result.data.error ?? "Miratimi nuk u krye.");
        else router.refresh();
      }}>Mirato</Button>}
      {status === "APPROVED" && <a className="text-sm text-primary" href={`/api/lab/orders/${orderId}/pdf`}>PDF</a>}
    </div>
  );
}

export function ImagingForm({ patients }: { patients: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-2" onSubmit={async (event) => {
      event.preventDefault();
      const formEl = event.currentTarget;
      const form = new FormData(formEl);
      const result = await send("/api/imaging", {
        patientId: form.get("patientId"),
        modality: form.get("modality"),
        examinedAt: new Date(String(form.get("examinedAt"))).toISOString(),
        report: form.get("report"),
      });
      if (!result.ok) return toast.error(result.data.error ?? "Ekzaminimi nuk u ruajt.");
      formEl.reset();
      router.refresh();
    }}>
      <select name="patientId" className="h-9 rounded-lg border bg-background px-3 text-sm">{patients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <select name="modality" className="h-9 rounded-lg border bg-background px-3 text-sm">
        <option value="RADIOGRAPH">Radiografi</option>
        <option value="ULTRASOUND">Ekografi</option>
      </select>
      <AlbanianDateTimeField name="examinedAt" required />
      <Input name="report" placeholder="Raporti i ekzaminimit" />
      <Button type="submit" className="md:col-span-2">Ruaj ekzaminimin</Button>
    </form>
  );
}

export function ImagingReportForm({ studyId, report }: { studyId: string; report: string }) {
  const router = useRouter();
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const response = await fetch(`/api/imaging/${studyId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ report: form.get("report") }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) return toast.error(data.error ?? "Raporti nuk u ruajt.");
        toast.success("Raporti u ruajt.");
        router.refresh();
      }}
    >
      <Textarea name="report" defaultValue={report} required placeholder="Raporti i ekzaminimit" />
      <Button type="submit" size="sm">Ruaj raportin</Button>
    </form>
  );
}
