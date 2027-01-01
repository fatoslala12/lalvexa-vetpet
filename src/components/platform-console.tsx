"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlbanianDateField } from "@/components/albanian-date-field";
import { Label } from "@/components/ui/label";
import { MODULES, planLabel } from "@/lib/plans";
import { PencilEdit, ReadField } from "@/components/pencil-edit";
import { formatAlbanianDateInput } from "@/lib/albanian-date";

const clinicFields = [
  ["name", "Emri"],
  ["slug", "Slug"],
  ["city", "Qyteti"],
  ["nipt", "NIPT"],
  ["address", "Adresa"],
  ["phone", "Telefoni"],
  ["email", "Email"],
] as const;

const fieldClass = "h-10 bg-white";

type ClinicRow = {
  id: string;
  name: string;
  active: boolean;
  users: number;
  storage: string;
  modules: string[];
  plan: string;
  status: string | null;
  seats: number | null;
  renewsAt: string | null;
};

type PlanRow = {
  code: string;
  name: string;
  maxUsers: number;
  maxBranches: number;
  storageMb: number;
  modules: string[];
};

export function PlatformConsole({ clinics, plans }: { clinics: ClinicRow[]; plans: PlanRow[] }) {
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
    event.currentTarget.reset();
    router.refresh();
  }

  async function patchClinic(id: string, body: Record<string, unknown>) {
    const response = await fetch(`/api/platform/clinics/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Klinika nuk u përditësua.");
      return false;
    }
    toast.success("Klinika u përditësua.");
    router.refresh();
    return true;
  }

  async function savePlan(plan: PlanRow, form: HTMLFormElement) {
    const data = new FormData(form);
    const modules = MODULES.filter((item) => data.get(`module-${item.id}`) === "on").map((item) => item.id);
    const response = await fetch("/api/platform/plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: plan.code,
        maxUsers: Number(data.get("maxUsers")),
        maxBranches: Number(data.get("maxBranches")),
        storageMb: Number(data.get("storageMb")),
        modules,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(payload.error ?? "Plani nuk u ruajt.");
      return false;
    }
    toast.success("Plani u ruajt.");
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-3">
      <section className="grid gap-3 xl:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.code} className="surface-card space-y-3 p-4">
            <PencilEdit
              canEdit
              title={plan.name}
              view={(
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <ReadField label="Përdorues" value={String(plan.maxUsers)} />
                    <ReadField label="Degë" value={String(plan.maxBranches)} />
                    <ReadField label="Hapësira MB" value={String(plan.storageMb)} />
                  </div>
                  <p className="text-xs text-muted-foreground">{plan.modules.length} module të hapura</p>
                </div>
              )}
            >
              {(close) => (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void savePlan(plan, event.currentTarget).then((saved) => { if (saved) close(); });
                  }}
                >
                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-xs text-muted-foreground">Përdorues<Input name="maxUsers" type="number" defaultValue={plan.maxUsers} className="mt-1 h-9 bg-white" /></label>
                    <label className="text-xs text-muted-foreground">Degë<Input name="maxBranches" type="number" defaultValue={plan.maxBranches} className="mt-1 h-9 bg-white" /></label>
                    <label className="text-xs text-muted-foreground">Hapësira MB<Input name="storageMb" type="number" defaultValue={plan.storageMb} className="mt-1 h-9 bg-white" /></label>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-xs">
                    {MODULES.map((item) => (
                      <label key={item.id} className="flex items-center gap-2">
                        <input type="checkbox" name={`module-${item.id}`} defaultChecked={plan.modules.includes(item.id)} />
                        {item.label}
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" className="h-9 flex-1 rounded-xl">Ruaj planin</Button>
                    <Button type="button" variant="outline" onClick={close}>Anulo</Button>
                  </div>
                </form>
              )}
            </PencilEdit>
          </article>
        ))}
      </section>

      <section className="space-y-3">
        {clinics.map((clinic) => (
          <article key={clinic.id} className="surface-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{clinic.name}</h2>
                <p className="text-sm text-muted-foreground">{planLabel(clinic.plan)} · {clinic.status ?? "Pa status"} · {clinic.users} përdorues · {clinic.storage}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${clinic.active ? "bg-[#e7f6f4] text-[#0d766e]" : "bg-amber-50 text-amber-800"}`}>
                {clinic.active ? "E aktivizuar" : "E çaktivizuar"}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => patchClinic(clinic.id, { active: !clinic.active })}>
                {clinic.active ? "Çaktivizo" : "Aktivizo"}
              </Button>
              {plans.map((plan) => (
                <Button key={plan.code} type="button" variant={clinic.plan === plan.name ? "default" : "outline"} onClick={() => patchClinic(clinic.id, { plan: plan.code, status: clinic.status === "ACTIVE" ? "ACTIVE" : "TRIAL" })}>
                  {plan.name}
                </Button>
              ))}
              <Button type="button" variant="outline" onClick={() => patchClinic(clinic.id, { status: "ACTIVE" })}>Abonim aktiv</Button>
              <Button type="button" variant="outline" onClick={() => patchClinic(clinic.id, { status: "CANCELLED" })}>Ndërprit abonimin</Button>
            </div>
            <div className="mt-3">
              <PencilEdit
                canEdit
                title="Afati i kontratës"
                view={<ReadField label="Data e rinovimit" value={clinic.renewsAt ? formatAlbanianDateInput(clinic.renewsAt.slice(0, 10)) : "Pa afat"} />}
              >
                {(close) => (
                  <form
                    className="grid gap-2 md:grid-cols-[1fr_auto]"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const value = String(new FormData(event.currentTarget).get("renewsAt") ?? "");
                      void patchClinic(clinic.id, { renewsAt: value ? new Date(`${value}T12:00:00+01:00`).toISOString() : null }).then((saved) => { if (saved) close(); });
                    }}
                  >
                    <label className="text-xs text-muted-foreground">
                      Afati i kontratës
                      <AlbanianDateField name="renewsAt" defaultValue={clinic.renewsAt?.slice(0, 10) ?? ""} className="mt-1" />
                    </label>
                    <div className="flex gap-2 self-end">
                      <Button type="submit">Ruaj afatin</Button>
                      <Button type="button" variant="outline" onClick={close}>Anulo</Button>
                    </div>
                  </form>
                )}
              </PencilEdit>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {MODULES.map((item) => {
                const on = clinic.modules.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs ${on ? "bg-[#e7f6f4] text-[#0d766e]" : "bg-muted text-muted-foreground"}`}
                    onClick={() => patchClinic(clinic.id, { modules: on ? clinic.modules.filter((id) => id !== item.id) : [...clinic.modules, item.id] })}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </section>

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
          <div className="space-y-1">
            <Label htmlFor="adminName">Administratori</Label>
            <Input id="adminName" name="adminName" required className={fieldClass} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="adminEmail">Email i administratorit</Label>
            <Input id="adminEmail" name="adminEmail" required className={fieldClass} />
          </div>
          <div className="space-y-1 md:col-span-2">
            <Label htmlFor="adminPassword">Fjalëkalimi fillestar</Label>
            <Input id="adminPassword" name="adminPassword" type="password" minLength={8} required className={fieldClass} />
          </div>
        </div>
        <Button type="submit" disabled={pending} className="h-10 w-full rounded-xl">
          {pending ? "Duke krijuar…" : "Krijo klinikën"}
        </Button>
      </form>
    </div>
  );
}
