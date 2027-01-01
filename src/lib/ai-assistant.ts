import { prisma } from "@/lib/prisma";
import { patientScope, userCan, type SessionUser } from "@/lib/auth";

const SUGGESTION = "Sugjerim. Duhet të kontrollohet nga veterineri. Nuk është diagnozë, recetë, dozë apo vendim klinik.";

export async function runAssistant(input: {
  user: SessionUser & { clinicId: string };
  kind: "SUMMARY" | "NOTES" | "TRANSCRIPT" | "REPORT" | "SEARCH";
  patientId?: string;
  text?: string;
  authorized: boolean;
  allowExternal: boolean;
}) {
  if (!input.authorized) {
    return { error: "Duhet autorizimi para se të përpunohet informacioni.", status: 400 as const };
  }

  const clinic = await prisma.clinic.findUnique({ where: { id: input.user.clinicId } });
  const externalReady = Boolean(clinic?.aiEnabled && input.allowExternal && process.env.AI_API_URL && process.env.AI_API_KEY);

  const clinicalKinds = new Set(["SUMMARY", "NOTES", "TRANSCRIPT", "REPORT"]);
  if (clinicalKinds.has(input.kind) && !userCan(input.user, "clinical_records", "VIEW")) {
    return { error: "Përmbledhja klinike kërkon akses në kartelë.", status: 403 as const };
  }
  if (input.kind === "SEARCH" && !userCan(input.user, "patients", "VIEW") && !userCan(input.user, "clinical_records", "VIEW")) {
    return { error: "Kërkimi kërkon akses në të dhënat e klinikës.", status: 403 as const };
  }

  let context = "";
  if (input.patientId) {
    if (!userCan(input.user, "clinical_records", "VIEW") && !userCan(input.user, "patients", "VIEW")) {
      return { error: "Nuk ke akses në këtë kartelë.", status: 403 as const };
    }
    const patient = await prisma.patient.findFirst({
      where: { id: input.patientId, ...patientScope(input.user) },
      include: {
        visits: { where: { status: "FINALIZED" }, orderBy: { visitedAt: "desc" }, take: 8 },
        vaccinations: { orderBy: { administeredAt: "desc" }, take: 6 },
        prescriptions: { where: { status: "ISSUED" }, include: { items: true }, take: 4 },
      },
    });
    if (!patient) return { error: "Kafsha nuk u gjet.", status: 404 as const };
    context = [
      `${patient.name}, ${patient.breed}`,
      patient.allergies ? `Alergji: ${patient.allergies}` : "",
      ...patient.visits.map((visit) => `Vizitë ${visit.visitedAt.toISOString().slice(0, 10)}: ${visit.diagnosis || visit.complaint}. Trajtimi i shënuar: ${visit.treatment || "—"}`),
      ...patient.vaccinations.map((item) => `Vaksinë ${item.vaccineType}`),
      ...patient.prescriptions.map((item) => `Recetë e lëshuar: ${item.items.map((line) => line.medication).join(", ")}`),
    ].filter(Boolean).join("\n");
  }

  if (input.kind === "SEARCH") {
    const query = (input.text ?? "").trim();
    if (query.length < 2) return { error: "Shkruaj të paktën dy karaktere.", status: 400 as const };
    const patients = userCan(input.user, "patients", "VIEW")
      ? await prisma.patient.findMany({
          where: { ...patientScope(input.user), OR: [{ name: { contains: query, mode: "insensitive" } }, { breed: { contains: query, mode: "insensitive" } }] },
          take: 6,
        })
      : [];
    context = patients.map((patient) => `${patient.name} · ${patient.breed}`).join("\n") || "Nuk u gjet asnjë rezultat brenda aksesit tënd.";
  }

  const local = localSuggestion(input.kind, context, input.text ?? "");
  let output = local;
  let provider = "local";

  if (externalReady) {
    const remote = await callConfiguredProvider(input.kind, context, input.text ?? "");
    if (remote) {
      output = remote;
      provider = "configured";
    }
  }

  const draft = await prisma.aiDraft.create({
    data: {
      clinicId: input.user.clinicId,
      userId: input.user.id,
      patientId: input.patientId ?? null,
      kind: input.kind,
      input: (input.text ?? context).slice(0, 4000),
      output: `${SUGGESTION}\n\n${output}`.slice(0, 8000),
      provider,
    },
  });

  return {
    status: 200 as const,
    draft: {
      id: draft.id,
      output: draft.output,
      provider: draft.provider,
      externalSent: provider === "configured",
    },
  };
}

function localSuggestion(kind: string, context: string, text: string) {
  if (kind === "NOTES") {
    const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    return [
      "Strukturë e propozuar e shënimeve:",
      `Subjektive: ${lines[0] ?? "—"}`,
      `Objektive: ${lines[1] ?? "—"}`,
      `Vlerësim për kontroll nga veterineri: ${lines[2] ?? "—"}`,
      `Plan i propozuar: ${lines.slice(3).join(" ") || "—"}`,
    ].join("\n");
  }
  if (kind === "TRANSCRIPT") {
    return `Transkript i autorizuar:\n${text.trim() || "Nuk u dha tekst diktimi."}`;
  }
  if (kind === "REPORT") {
    return `Skicë raporti:\n${context || text || "Nuk ka të dhëna të mjaftueshme."}\n\nKjo skicë nuk zëvendëson raportin e nënshkruar.`;
  }
  if (kind === "SEARCH") {
    return `Rezultate brenda aksesit:\n${context}`;
  }
  return `Përmbledhje e historikut:\n${context || "Nuk ka historik të finalizuar."}`;
}

async function callConfiguredProvider(kind: string, context: string, text: string) {
  try {
    const response = await fetch(process.env.AI_API_URL!, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind,
        instruction: "Kthe vetëm një sugjerim. Mos finalizo diagnozë, recetë, dozë ose vendim klinik.",
        context,
        text,
      }),
    });
    if (!response.ok) return null;
    const data = await response.json().catch(() => null) as { output?: string } | null;
    return data?.output?.slice(0, 6000) ?? null;
  } catch {
    return null;
  }
}
