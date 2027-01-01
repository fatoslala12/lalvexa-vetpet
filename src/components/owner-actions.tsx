"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileField } from "@/components/file-field";
import { PencilEdit, ReadField } from "@/components/pencil-edit";

type OwnerValues = {
  id?: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  altContactName: string;
  altContactPhone: string;
  preferEmail: boolean;
  preferSms: boolean;
  preferCall: boolean;
};

const emptyOwner: OwnerValues = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  city: "Tiranë",
  address: "",
  altContactName: "",
  altContactPhone: "",
  preferEmail: true,
  preferSms: false,
  preferCall: true,
};

export function OwnerForm({ initial, onDone, canEdit = true }: { initial?: OwnerValues; onDone?: () => void; canEdit?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState<OwnerValues>(initial ?? emptyOwner);
  const [pending, setPending] = useState(false);
  const closeEdit = useRef<(() => void) | null>(null);

  function set<K extends keyof OwnerValues>(key: K, value: OwnerValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    const response = await fetch(form.id ? `/api/clients/${form.id}` : "/api/clients", {
      method: form.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      toast.error(data.error ?? "Pronari nuk u ruajt.");
      return;
    }
    toast.success(form.id ? "Të dhënat e pronarit u përditësuan." : "Pronari u regjistrua.");
    if (!form.id) setForm(emptyOwner);
    closeEdit.current?.();
    onDone?.();
    if (!form.id && data.client?.id) router.push(`/klientet/${data.client.id}`);
    else router.refresh();
  }

  const fields = (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
      <div className="space-y-1"><Label htmlFor="firstName">Emri</Label><Input id="firstName" value={form.firstName} onChange={(e) => set("firstName", e.target.value)} required /></div>
      <div className="space-y-1"><Label htmlFor="lastName">Mbiemri</Label><Input id="lastName" value={form.lastName} onChange={(e) => set("lastName", e.target.value)} required /></div>
      <div className="space-y-1"><Label htmlFor="phone">Telefoni</Label><Input id="phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} required /></div>
      <div className="space-y-1"><Label htmlFor="email">Email</Label><Input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="city">Qyteti</Label><Input id="city" value={form.city} onChange={(e) => set("city", e.target.value)} required /></div>
      <div className="space-y-1"><Label htmlFor="address">Adresa</Label><Input id="address" value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="altName">Kontakt alternativ</Label><Input id="altName" value={form.altContactName} onChange={(e) => set("altContactName", e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="altPhone">Telefoni alternativ</Label><Input id="altPhone" value={form.altContactPhone} onChange={(e) => set("altContactPhone", e.target.value)} /></div>
      <div className="flex flex-wrap gap-4 text-sm md:col-span-2">
        <label className="flex gap-2"><input type="checkbox" checked={form.preferCall} onChange={(e) => set("preferCall", e.target.checked)} /> Telefon</label>
        <label className="flex gap-2"><input type="checkbox" checked={form.preferEmail} onChange={(e) => set("preferEmail", e.target.checked)} /> Email</label>
        <label className="flex gap-2"><input type="checkbox" checked={form.preferSms} onChange={(e) => set("preferSms", e.target.checked)} /> SMS</label>
      </div>
      <Button type="submit" disabled={pending} className="md:col-span-2">{pending ? "Duke ruajtur…" : form.id ? "Ruaj ndryshimet" : "Regjistro pronarin"}</Button>
    </form>
  );

  if (!form.id) return fields;

  return (
    <PencilEdit
      canEdit={canEdit}
      title="Të dhënat e pronarit"
      view={(
        <div className="grid gap-2 md:grid-cols-2">
          <ReadField label="Emri" value={form.firstName} />
          <ReadField label="Mbiemri" value={form.lastName} />
          <ReadField label="Telefoni" value={form.phone} />
          <ReadField label="Email" value={form.email} />
          <ReadField label="Qyteti" value={form.city} />
          <ReadField label="Adresa" value={form.address} />
          <ReadField label="Kontakt alternativ" value={form.altContactName} />
          <ReadField label="Telefoni alternativ" value={form.altContactPhone} />
          <ReadField label="Komunikimi" value={[form.preferCall ? "telefon" : "", form.preferEmail ? "email" : "", form.preferSms ? "SMS" : ""].filter(Boolean).join(", ")} />
        </div>
      )}
    >
      {(close) => {
        closeEdit.current = close;
        return (
          <div className="space-y-2">
            {fields}
            <Button type="button" variant="outline" onClick={() => { setForm(initial ?? emptyOwner); close(); }}>Anulo</Button>
          </div>
        );
      }}
    </PencilEdit>
  );
}

export function ConsentForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch(`/api/clients/${clientId}/consents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: form.get("kind"),
        granted: form.get("granted") === "true",
        notes: form.get("notes"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Pëlqimi nuk u ruajt.");
      return;
    }
    toast.success("Pëlqimi u ruajt.");
    formEl.reset();
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-2 md:grid-cols-3">
      <Input name="kind" required placeholder="Lloji i pëlqimit" />
      <select name="granted" className="h-9 rounded-lg border bg-background px-3 text-sm" defaultValue="true">
        <option value="true">Dhënë</option>
        <option value="false">Refuzuar</option>
      </select>
      <Input name="notes" placeholder="Shënim" />
      <Button type="submit" className="md:col-span-3">Ruaj pëlqimin</Button>
    </form>
  );
}

export function DocumentUpload({
  patientId,
  clientId,
  visitId,
  vaccinationId,
  surgeryId,
  hospitalizationId,
  labOrderId,
  imagingStudyId,
}: {
  patientId?: string;
  clientId?: string;
  visitId?: string;
  vaccinationId?: string;
  surgeryId?: string;
  hospitalizationId?: string;
  labOrderId?: string;
  imagingStudyId?: string;
}) {
  const router = useRouter();
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    if (patientId) form.set("patientId", patientId);
    if (clientId) form.set("clientId", clientId);
    if (visitId) form.set("visitId", visitId);
    if (vaccinationId) form.set("vaccinationId", vaccinationId);
    if (surgeryId) form.set("surgeryId", surgeryId);
    if (hospitalizationId) form.set("hospitalizationId", hospitalizationId);
    if (labOrderId) form.set("labOrderId", labOrderId);
    if (imagingStudyId) form.set("imagingStudyId", imagingStudyId);
    const response = await fetch("/api/documents", { method: "POST", body: form });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Dokumenti nuk u ngarkua.");
      return;
    }
    toast.success("Dokumenti u ngarkua.");
    formEl.reset();
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-2 md:grid-cols-3">
      <Input name="title" required placeholder="Titulli" />
      <Input name="kind" placeholder="Lloji, p.sh. Pëlqim" defaultValue="Dokument" />
      <FileField name="file" required accept=".pdf,.jpg,.jpeg,.png,.webp" />
      <Button type="submit" className="md:col-span-3">Ngarko dokumentin</Button>
    </form>
  );
}

export function ClientImportExport({ canImport, canExport }: { canImport: boolean; canExport: boolean }) {
  const router = useRouter();
  async function onImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/clients/import", { method: "POST", body });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Importi dështoi.");
      return;
    }
    toast.success(`U importuan ${data.created}. U anashkaluan ${data.skipped} dublikata ose rreshta bosh.`);
    router.refresh();
  }
  return (
    <div className="flex flex-wrap gap-2">
      {canExport && (
        <button
          type="button"
          className="inline-flex h-8 items-center rounded-lg border px-3 text-sm"
          onClick={() => {
            const link = document.createElement("a");
            link.href = "/api/clients/export";
            link.download = "pronaret.xlsx";
            link.click();
          }}
        >
          Eksporto Excel
        </button>
      )}
      {canImport && (
        <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border px-3 text-sm">
          Importo Excel
          <input type="file" accept=".xlsx" className="hidden" onChange={onImport} />
        </label>
      )}
    </div>
  );
}
