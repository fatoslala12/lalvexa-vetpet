"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

async function send(url: string, body: unknown, method = "POST") {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}

export function NewVisitForm({ patients }: { patients: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const result = await send("/api/visits", {
          patientId: form.get("patientId"),
          visitType: form.get("visitType"),
          complaint: form.get("complaint"),
        });
        if (!result.ok) {
          toast.error(result.data.error ?? "Vizita nuk u hap.");
          return;
        }
        router.push(`/vizitat/${result.data.visit.id}`);
      }}
    >
      <select name="patientId" required className="h-9 rounded-lg border bg-background px-3 text-sm">
        {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
      </select>
      <Input name="visitType" defaultValue="Konsultë" />
      <Input name="complaint" required minLength={3} placeholder="Arsyeja e paraqitjes" />
      <Button type="submit" className="md:col-span-3">Hap vizitë draft</Button>
    </form>
  );
}

export function ChargeForm({
  visitId,
  services,
  products,
}: {
  visitId: string;
  services: Array<{ id: string; name: string }>;
  products: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const [kind, itemId] = String(form.get("itemId")).split(":");
        const result = await send(`/api/visits/${visitId}/charges`, {
          kind,
          serviceId: kind === "SERVICE" ? itemId : undefined,
          inventoryItemId: kind === "PRODUCT" ? itemId : undefined,
          quantity: Number(form.get("quantity") || 1),
        });
        if (!result.ok) {
          toast.error(result.data.error ?? "Zëri nuk u regjistrua.");
          return;
        }
        toast.success("Shërbimi ose produkti u lidh me vizitën.");
        formEl.reset();
        router.refresh();
      }}
    >
      <select name="itemId" required className="h-9 rounded-lg border bg-background px-3 text-sm md:col-span-2">
        {services.map((item) => <option key={item.id} value={`SERVICE:${item.id}`}>Shërbim · {item.name}</option>)}
        {products.map((item) => <option key={item.id} value={`PRODUCT:${item.id}`}>Magazinë · {item.name}</option>)}
      </select>
      <Input name="quantity" type="number" min={0.1} step="0.1" defaultValue={1} />
      <Button type="submit">Shto në vizitë</Button>
    </form>
  );
}

export function InvoiceFromVisitButton({ visitId }: { visitId: string }) {
  const router = useRouter();
  return (
    <Button
      variant="outline"
      onClick={async () => {
        const result = await send(`/api/visits/${visitId}/invoice`, {});
        if (!result.ok) {
          toast.error(result.data.error ?? "Fatura nuk u krijua.");
          return;
        }
        toast.success(`Fatura ${result.data.invoice.number} u krijua.`);
        router.refresh();
      }}
    >
      Krijo faturë nga vizita
    </Button>
  );
}

export function PrescriptionForm({ patientId, visitId }: { patientId: string; visitId?: string }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/prescriptions", {
          patientId,
          visitId,
          issue: true,
          items: [{
            medication: form.get("medication"),
            dose: form.get("dose"),
            form: form.get("form"),
            frequency: form.get("frequency"),
            duration: form.get("duration"),
            instructions: form.get("instructions"),
          }],
        });
        if (!result.ok) {
          toast.error(result.data.error ?? "Receta nuk u lëshua.");
          return;
        }
        toast.success("Receta u lëshua nga veterineri.");
        formEl.reset();
        router.refresh();
      }}
    >
      <Input name="medication" required placeholder="Medikamenti" />
      <Input name="dose" required placeholder="Doza e vendosur nga veterineri" />
      <Input name="form" required placeholder="Forma" />
      <Input name="frequency" required placeholder="Frekuenca" />
      <Input name="duration" required placeholder="Kohëzgjatja" />
      <Input name="instructions" required placeholder="Udhëzimet" />
      <Button type="submit" className="md:col-span-2">Lësho recetën</Button>
    </form>
  );
}

export function VaccinationForm({
  patientId,
  visitId,
  patients,
}: {
  patientId?: string;
  visitId?: string;
  patients?: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/vaccinations", {
          patientId: patientId ?? form.get("patientId"),
          visitId,
          vaccineType: form.get("vaccineType"),
          manufacturer: form.get("manufacturer"),
          lotNumber: form.get("lotNumber"),
          administeredAt: new Date(String(form.get("administeredAt"))).toISOString(),
          nextDoseAt: form.get("nextDoseAt") ? new Date(String(form.get("nextDoseAt"))).toISOString() : undefined,
          expiresAt: form.get("expiresAt") ? new Date(String(form.get("expiresAt"))).toISOString() : undefined,
          notes: form.get("notes"),
        });
        if (!result.ok) {
          toast.error(result.data.error ?? "Vaksina nuk u regjistrua.");
          return;
        }
        toast.success("Vaksinimi u regjistrua.");
        formEl.reset();
        router.refresh();
      }}
    >
      {patients && (
        <select name="patientId" required className="h-9 rounded-lg border bg-background px-3 text-sm md:col-span-2">
          {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
        </select>
      )}
      <Input name="vaccineType" required placeholder="Lloji i vaksinës" />
      <Input name="manufacturer" required placeholder="Prodhuesi" />
      <Input name="lotNumber" required placeholder="Numri i lotit" />
      <Input name="administeredAt" type="date" required />
      <Input name="nextDoseAt" type="date" />
      <Input name="expiresAt" type="date" />
      <Input name="notes" placeholder="Dokumentacion / shënim" className="md:col-span-2" />
      <Button type="submit" className="md:col-span-2">Regjistro vaksinën</Button>
    </form>
  );
}

export function PreventiveForm({ patientId, visitId }: { patientId: string; visitId?: string }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/preventive", {
          patientId,
          visitId,
          kind: form.get("kind"),
          product: form.get("product"),
          dose: form.get("dose"),
          givenAt: new Date(String(form.get("givenAt"))).toISOString(),
          nextDueAt: form.get("nextDueAt") ? new Date(String(form.get("nextDueAt"))).toISOString() : undefined,
        });
        if (!result.ok) {
          toast.error(result.data.error ?? "Regjistrimi nuk u ruajt.");
          return;
        }
        toast.success("Kujdesi parandalues u regjistrua.");
        formEl.reset();
        router.refresh();
      }}
    >
      <select name="kind" className="h-9 rounded-lg border bg-background px-3 text-sm">
        <option value="DEWORMING">Dehelmintizim</option>
        <option value="PERIODIC">Kontroll periodik</option>
        <option value="ANTIPARASITIC">Trajtim antiparazitar</option>
      </select>
      <Input name="product" required placeholder="Produkti" />
      <Input name="dose" required placeholder="Doza e vendosur nga veterineri" />
      <Input name="givenAt" type="date" required />
      <Input name="nextDueAt" type="date" />
      <Button type="submit">Ruaj</Button>
    </form>
  );
}

export function PlanActions({
  patients,
  protocols,
  proposed,
}: {
  patients: Array<{ id: string; name: string }>;
  protocols: Array<{ id: string; name: string; approved: boolean }>;
  proposed: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  return (
    <div className="space-y-3">
      <form
        className="grid gap-2 md:grid-cols-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await send("/api/vaccine-plans", { patientId: form.get("patientId"), protocolId: form.get("protocolId") });
          if (!result.ok) {
            toast.error(result.data.error ?? "Plani nuk u gjenerua.");
            return;
          }
          toast.success("Plani u propozua dhe pret miratimin e veterinerit.");
          router.refresh();
        }}
      >
        <select name="patientId" className="h-9 rounded-lg border bg-background px-3 text-sm">{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select>
        <select name="protocolId" className="h-9 rounded-lg border bg-background px-3 text-sm">{protocols.filter((item) => item.approved).map((protocol) => <option key={protocol.id} value={protocol.id}>{protocol.name}</option>)}</select>
        <Button type="submit">Gjenero planin</Button>
      </form>
      {proposed.map((item) => (
        <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
          <span>{item.label}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              const result = await send(`/api/vaccine-plans/${item.id}`, { status: "APPROVED" }, "PATCH");
              if (!result.ok) toast.error(result.data.error ?? "Plani nuk u miratua.");
              else router.refresh();
            }}
          >
            Mirato
          </Button>
        </div>
      ))}
    </div>
  );
}

export function ProtocolForm() {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/protocols", {
          name: form.get("name"),
          species: form.get("species"),
          approve: true,
          doses: [
            { vaccineType: form.get("dose1"), ageWeeks: Number(form.get("age1") || 8) },
            { vaccineType: form.get("dose2"), intervalDays: Number(form.get("interval") || 21) },
          ],
        });
        if (!result.ok) {
          toast.error(result.data.error ?? "Skema nuk u ruajt.");
          return;
        }
        toast.success("Skema u miratua nga veterineri.");
        formEl.reset();
        router.refresh();
      }}
    >
      <Input name="name" required placeholder="Emri i skemës" />
      <select name="species" className="h-9 rounded-lg border bg-background px-3 text-sm">
        <option value="DOG">Qen</option>
        <option value="CAT">Mace</option>
      </select>
      <Input name="dose1" required placeholder="Vaksina e parë" />
      <Input name="age1" type="number" defaultValue={8} />
      <Input name="dose2" required placeholder="Doza pasuese" />
      <Input name="interval" type="number" defaultValue={21} />
      <Button type="submit" className="md:col-span-2">Ruaj dhe mirato skemën</Button>
    </form>
  );
}

export function InventoryForm() {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 md:grid-cols-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const result = await send("/api/inventory", {
          name: form.get("name"),
          unit: form.get("unit"),
          quantity: Number(form.get("quantity")),
          priceAll: Number(form.get("priceAll")),
        });
        if (!result.ok) {
          toast.error(result.data.error ?? "Produkti nuk u ruajt.");
          return;
        }
        toast.success("Produkti u shtua në magazinë.");
        formEl.reset();
        router.refresh();
      }}
    >
      <Input name="name" required placeholder="Produkti" />
      <Input name="unit" defaultValue="copë" />
      <Input name="quantity" type="number" required placeholder="Sasia" />
      <Input name="priceAll" type="number" required placeholder="Çmimi ALL" />
      <Button type="submit" className="md:col-span-4">Shto në magazinë</Button>
    </form>
  );
}
