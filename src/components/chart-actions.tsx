"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlbanianDateField } from "@/components/albanian-date-field";
import { Label } from "@/components/ui/label";
import { Pencil } from "lucide-react";
import { PencilEdit, ReadField } from "@/components/pencil-edit";

export function RecordForm({ patientId, defaultKind = "NOTE" }: { patientId: string; defaultKind?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    setPending(true);
    const response = await fetch(`/api/patients/${patientId}/records`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: form.get("kind"),
        title: form.get("title"),
        body: form.get("body"),
      }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      toast.error(data.error ?? "Shënimi nuk u ruajt.");
      return;
    }
    toast.success("Shënimi u ruajt në kartelë.");
    formEl.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border bg-card p-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="kind">Lloji</Label>
          <select id="kind" name="kind" defaultValue={defaultKind} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
            <option value="VISIT">Vizitë</option>
            <option value="VACCINE">Vaksinë</option>
            <option value="TREATMENT">Trajtim</option>
            <option value="PRESCRIPTION">Recetë</option>
            <option value="LAB">Analizë</option>
            <option value="SURGERY">Kirurgji</option>
            <option value="NOTE">Shënim</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="title">Titulli</Label>
          <Input id="title" name="title" required minLength={2} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="body">Përshkrimi</Label>
        <textarea id="body" name="body" required minLength={2} className="min-h-24 w-full rounded-lg border bg-background px-3 py-2 text-sm" />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Duke ruajtur…" : "Shto në kartelë"}</Button>
    </form>
  );
}

export function WeightForm({ patientId }: { patientId: string }) {
  const router = useRouter();
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/patients/${patientId}/weights`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weightKg: Number(form.get("weightKg")) }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Pesha nuk u ruajt.");
      return;
    }
    toast.success("Pesha u shtua në historik.");
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <Input name="weightKg" type="number" step="0.1" min="0.1" required placeholder="Pesha kg" />
      <Button type="submit">Ruaj peshën</Button>
    </form>
  );
}

export function ShareForm({
  patientId,
  sharePublicName,
  sharePublicSpecies,
  sharePublicVaccines,
  sharePublicContact,
}: {
  patientId: string;
  sharePublicName: boolean;
  sharePublicSpecies: boolean;
  sharePublicVaccines: boolean;
  sharePublicContact: boolean;
}) {
  const router = useRouter();
  async function onSubmit(event: React.FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/patients/${patientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sharePublicName: form.get("sharePublicName") === "on",
        sharePublicSpecies: form.get("sharePublicSpecies") === "on",
        sharePublicVaccines: form.get("sharePublicVaccines") === "on",
        sharePublicContact: form.get("sharePublicContact") === "on",
      }),
    });
    if (!response.ok) {
      toast.error("Lejet e profilit publik nuk u ruajtën.");
      return;
    }
    toast.success("Profili publik u përditësua.");
    close();
    router.refresh();
  }
  return (
    <PencilEdit
      canEdit
      title="Lejet e profilit publik"
      view={(
        <div className="grid gap-2 sm:grid-cols-2">
          <ReadField label="Emri" value={sharePublicName ? "I dukshëm" : "I fshehur"} />
          <ReadField label="Lloji" value={sharePublicSpecies ? "I dukshëm" : "I fshehur"} />
          <ReadField label="Vaksinat" value={sharePublicVaccines ? "Të dukshme" : "Të fshehura"} />
          <ReadField label="Telefoni i pronarit" value={sharePublicContact ? "I dukshëm" : "I fshehur"} />
        </div>
      )}
    >
      {(close) => (
        <form onSubmit={(event) => void onSubmit(event, close)} className="space-y-2 text-sm">
          <label className="flex gap-2"><input type="checkbox" name="sharePublicName" defaultChecked={sharePublicName} /> Emri</label>
          <label className="flex gap-2"><input type="checkbox" name="sharePublicSpecies" defaultChecked={sharePublicSpecies} /> Lloji</label>
          <label className="flex gap-2"><input type="checkbox" name="sharePublicVaccines" defaultChecked={sharePublicVaccines} /> Vaksinat</label>
          <label className="flex gap-2"><input type="checkbox" name="sharePublicContact" defaultChecked={sharePublicContact} /> Telefoni i pronarit</label>
          <div className="flex gap-2">
            <Button type="submit" size="sm">Ruaj lejet e QR</Button>
            <Button type="button" size="sm" variant="outline" onClick={close}>Anulo</Button>
          </div>
        </form>
      )}
    </PencilEdit>
  );
}

export function RecordEditForm({ recordId, title, body }: { recordId: string; title: string; body: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/records/${recordId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: form.get("title"), body: form.get("body") }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Ndryshimi nuk u ruajt.");
      return;
    }
    toast.success("U ruajt versioni i ri me autor dhe datë.");
    setOpen(false);
    router.refresh();
  }
  if (!open) {
    return (
      <button type="button" className="pencil-button" aria-label="Ndrysho shënimin" onClick={() => setOpen(true)}>
        <Pencil className="size-4" />
      </button>
    );
  }
  return (
    <form onSubmit={onSubmit} className="mt-2 space-y-2">
      <Input name="title" defaultValue={title} required />
      <textarea name="body" defaultValue={body} required className="min-h-20 w-full rounded-lg border bg-background px-3 py-2 text-sm" />
      <div className="flex gap-2">
        <Button type="submit" size="sm">Ruaj versionin</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>Anulo</Button>
      </div>
    </form>
  );
}

export function PhotoUpload({ patientId }: { patientId: string }) {
  const router = useRouter();
  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.set("file", file);
    const response = await fetch(`/api/patients/${patientId}/photo`, { method: "POST", body });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Fotografia nuk u ruajt.");
      return;
    }
    toast.success("Fotografia e profilit u përditësua.");
    router.refresh();
  }
  return (
    <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border px-3 text-sm">
      Ngarko fotografinë
      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onChange} />
    </label>
  );
}

type AnimalOption = { id: string; label: string };

export function AnimalForm({
  clients,
  species,
  vets,
  clientId,
}: {
  clients: AnimalOption[];
  species: Array<{ code: string; name: string }>;
  vets: AnimalOption[];
  clientId?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const speciesCode = String(form.get("speciesCode") ?? "OTHER");
    const known = ["DOG", "CAT", "BIRD", "RABBIT", "HORSE", "EXOTIC", "OTHER"];
    const weight = String(form.get("weightKg") ?? "");
    setPending(true);
    const response = await fetch("/api/patients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: form.get("clientId"),
        name: form.get("name"),
        species: known.includes(speciesCode) ? speciesCode : "OTHER",
        speciesName: species.find((item) => item.code === speciesCode)?.name,
        breed: form.get("breed"),
        sex: form.get("sex"),
        birthDate: form.get("birthDate") || undefined,
        approximateAge: form.get("approximateAge") || undefined,
        weightKg: weight ? Number(weight) : undefined,
        color: form.get("color") || undefined,
        microchip: form.get("microchip") || undefined,
        passportNumber: form.get("passportNumber") || undefined,
        sterilization: form.get("sterilization"),
        allergies: form.get("allergies") || undefined,
        chronicConditions: form.get("chronicConditions") || undefined,
        primaryVetId: form.get("primaryVetId") || undefined,
      }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      toast.error(data.error ?? "Kafsha nuk u regjistrua.");
      return;
    }
    toast.success("Kafsha u regjistrua me ID dhe QR unike.");
    router.push(`/pacientet/${data.patient.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="clientId">Pronari</Label>
        <select id="clientId" name="clientId" required defaultValue={clientId ?? ""} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
          <option value="" disabled>Zgjidh pronarin</option>
          {clients.map((client) => <option key={client.id} value={client.id}>{client.label}</option>)}
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="name">Emri</Label><Input id="name" name="name" required /></div>
      <div className="space-y-1">
        <Label htmlFor="speciesCode">Lloji</Label>
        <select id="speciesCode" name="speciesCode" defaultValue={species.some((item) => item.code === "DOG") ? "DOG" : species[0]?.code} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
          {species.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="breed">Raca</Label><Input id="breed" name="breed" required /></div>
      <div className="space-y-1">
        <Label htmlFor="sex">Gjinia</Label>
        <select id="sex" name="sex" className="h-9 w-full rounded-lg border bg-background px-3 text-sm" defaultValue="UNKNOWN">
          <option value="MALE">Mashkull</option>
          <option value="FEMALE">Femër</option>
          <option value="UNKNOWN">E panjohur</option>
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="birthDate">Data e lindjes</Label><AlbanianDateField id="birthDate" name="birthDate" /></div>
      <div className="space-y-1"><Label htmlFor="approximateAge">Mosha e përafërt</Label><Input id="approximateAge" name="approximateAge" placeholder="p.sh. 3 vjeç" /></div>
      <div className="space-y-1"><Label htmlFor="weightKg">Pesha kg</Label><Input id="weightKg" name="weightKg" type="number" step="0.1" min="0.1" /></div>
      <div className="space-y-1"><Label htmlFor="color">Ngjyra</Label><Input id="color" name="color" /></div>
      <div className="space-y-1"><Label htmlFor="microchip">Mikroçipi</Label><Input id="microchip" name="microchip" /></div>
      <div className="space-y-1"><Label htmlFor="passportNumber">Pasaporta</Label><Input id="passportNumber" name="passportNumber" /></div>
      <div className="space-y-1">
        <Label htmlFor="sterilization">Sterilizimi</Label>
        <select id="sterilization" name="sterilization" className="h-9 w-full rounded-lg border bg-background px-3 text-sm" defaultValue="UNKNOWN">
          <option value="INTACT">I pasterilizuar</option>
          <option value="STERILIZED">I sterilizuar</option>
          <option value="UNKNOWN">E panjohur</option>
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="allergies">Alergjitë</Label><Input id="allergies" name="allergies" /></div>
      <div className="space-y-1"><Label htmlFor="chronicConditions">Sëmundjet kronike</Label><Input id="chronicConditions" name="chronicConditions" /></div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="primaryVetId">Veterineri përgjegjës</Label>
        <select id="primaryVetId" name="primaryVetId" className="h-9 w-full rounded-lg border bg-background px-3 text-sm" defaultValue="">
          <option value="">Pa caktuar</option>
          {vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.label}</option>)}
        </select>
      </div>
      <Button type="submit" disabled={pending} className="md:col-span-2">{pending ? "Duke ruajtur…" : "Regjistro kafshën"}</Button>
    </form>
  );
}

export function AnimalEditForm({
  patient,
  vets,
}: {
  patient: {
    id: string;
    name: string;
    breed: string;
    color: string;
    microchip: string;
    passportNumber: string;
    approximateAge: string;
    allergies: string;
    chronicConditions: string;
    sterilization: string;
    status: string;
    primaryVetId: string;
  };
  vets: AnimalOption[];
}) {
  const router = useRouter();
  async function onSubmit(event: React.FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/patients/${patient.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        breed: form.get("breed"),
        color: form.get("color"),
        microchip: form.get("microchip"),
        passportNumber: form.get("passportNumber"),
        approximateAge: form.get("approximateAge"),
        allergies: form.get("allergies"),
        chronicConditions: form.get("chronicConditions"),
        sterilization: form.get("sterilization"),
        status: form.get("status"),
        primaryVetId: form.get("primaryVetId") || null,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Kartela nuk u përditësua.");
      return;
    }
    toast.success("Të dhënat e kafshës u ruajtën.");
    close();
    router.refresh();
  }
  const sterilization = patient.sterilization === "STERILIZED" ? "I sterilizuar" : patient.sterilization === "INTACT" ? "I pasterilizuar" : "E panjohur";
  const status = patient.status === "HOSPITALIZED" ? "I shtruar" : patient.status === "DECEASED" ? "I ndjerë" : "Aktiv";
  const vetName = vets.find((vet) => vet.id === patient.primaryVetId)?.label ?? "Pa veteriner";

  return (
    <PencilEdit
      canEdit
      title="Të dhënat e kartelës"
      view={(
        <div className="grid gap-2 md:grid-cols-2">
          <ReadField label="Emri" value={patient.name} />
          <ReadField label="Raca" value={patient.breed} />
          <ReadField label="Ngjyra" value={patient.color} />
          <ReadField label="Mikroçipi" value={patient.microchip} />
          <ReadField label="Pasaporta" value={patient.passportNumber} />
          <ReadField label="Mosha e përafërt" value={patient.approximateAge} />
          <ReadField label="Alergjitë" value={patient.allergies} />
          <ReadField label="Sëmundjet kronike" value={patient.chronicConditions} />
          <ReadField label="Sterilizimi" value={sterilization} />
          <ReadField label="Statusi" value={status} />
          <ReadField label="Veterineri" value={vetName} />
        </div>
      )}
    >
      {(close) => (
        <form onSubmit={(event) => void onSubmit(event, close)} className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1"><Label>Emri</Label><Input name="name" defaultValue={patient.name} required /></div>
          <div className="space-y-1"><Label>Raca</Label><Input name="breed" defaultValue={patient.breed} required /></div>
          <div className="space-y-1"><Label>Ngjyra</Label><Input name="color" defaultValue={patient.color} /></div>
          <div className="space-y-1"><Label>Mikroçipi</Label><Input name="microchip" defaultValue={patient.microchip} /></div>
          <div className="space-y-1"><Label>Pasaporta</Label><Input name="passportNumber" defaultValue={patient.passportNumber} /></div>
          <div className="space-y-1"><Label>Mosha e përafërt</Label><Input name="approximateAge" defaultValue={patient.approximateAge} /></div>
          <div className="space-y-1"><Label>Alergjitë</Label><Input name="allergies" defaultValue={patient.allergies} /></div>
          <div className="space-y-1"><Label>Sëmundjet kronike</Label><Input name="chronicConditions" defaultValue={patient.chronicConditions} /></div>
          <div className="space-y-1">
            <Label>Sterilizimi</Label>
            <select name="sterilization" defaultValue={patient.sterilization} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
              <option value="INTACT">I pasterilizuar</option>
              <option value="STERILIZED">I sterilizuar</option>
              <option value="UNKNOWN">E panjohur</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label>Statusi</Label>
            <select name="status" defaultValue={patient.status} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
              <option value="ACTIVE">Aktiv</option>
              <option value="HOSPITALIZED">I shtruar</option>
              <option value="DECEASED">I ndjerë</option>
            </select>
          </div>
          <div className="space-y-1 md:col-span-2">
            <Label>Veterineri</Label>
            <select name="primaryVetId" defaultValue={patient.primaryVetId} className="h-9 w-full rounded-lg border bg-background px-3 text-sm">
              <option value="">Pa veteriner</option>
              {vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.label}</option>)}
            </select>
          </div>
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit">Ruaj kartelën</Button>
            <Button type="button" variant="outline" onClick={close}>Anulo</Button>
          </div>
        </form>
      )}
    </PencilEdit>
  );
}

export function SpeciesForm() {
  const router = useRouter();
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/species", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.get("name") }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Lloji nuk u ruajt.");
      return;
    }
    toast.success("Lloji i kafshës u shtua.");
    formEl.reset();
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
      <Input name="name" required placeholder="Lloj i ri, p.sh. Breshkë" className="max-w-xs" />
      <Button type="submit">Shto llojin</Button>
    </form>
  );
}

export function ArchiveRecordButton({ recordId }: { recordId: string }) {
  const router = useRouter();
  async function archive() {
    const response = await fetch(`/api/records/${recordId}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Kartela nuk u arkivua.");
      return;
    }
    toast.success("Shënimi u arkivua dhe nuk u fshi.");
    router.refresh();
  }
  return <Button type="button" size="sm" variant="outline" onClick={archive}>Arkivo</Button>;
}

export function ListSearch({ action, placeholder, defaultValue }: { action: string; placeholder: string; defaultValue?: string }) {
  return (
    <form action={action} className="flex gap-2">
      <Input name="q" defaultValue={defaultValue} placeholder={placeholder} />
      <Button type="submit" variant="outline">Kërko</Button>
    </form>
  );
}

export function ImportExportBar({ canImport, canExport }: { canImport: boolean; canExport: boolean }) {
  const router = useRouter();
  async function onImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/patients/import", { method: "POST", body });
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
            link.href = "/api/patients/export";
            link.download = "kafshet.xlsx";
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
