const base = process.env.APP_URL ?? "http://127.0.0.1:43147";
const password = process.env.DEMO_PASSWORD;
if (!password) {
  console.error("DEMO_PASSWORD mungon.");
  process.exit(1);
}

function cookieFrom(response) {
  const raw = response.headers.getSetCookie?.() ?? [];
  return raw.map((item) => item.split(";")[0]).join("; ");
}

async function login(email) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Hyrja dështoi për ${email}: ${data.error}`);
  return cookieFrom(response);
}

async function get(path, cookie) {
  const response = await fetch(`${base}${path}`, { headers: { cookie } });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

async function post(path, cookie, body) {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie, "Sec-Fetch-Site": "same-origin" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

const failures = [];
function check(name, ok, detail) {
  if (!ok) failures.push(`${name}: ${detail}`);
  else console.log(`OK  ${name}`);
}

const luna = await login("elira.hoxha@luna.vet");
const drin = await login("bledar.shala@drin.vet");
const owner = await login("ana.leka@luna.vet");
const finance = await login("finance.luna@luna.vet");
const reception = await login("tea.dervishi@luna.vet");
const superAdmin = await login("admin@lalvexa.al");

const lunaSearch = await get("/api/search?q=Drini", luna);
check("Luna nuk sheh pacientin e Drinit", lunaSearch.status === 200 && lunaSearch.data.results.length === 0, JSON.stringify(lunaSearch.data));

const drinSearch = await get("/api/search?q=Luna", drin);
check("Drin nuk sheh pacientët e Lunës", drinSearch.status === 200 && !drinSearch.data.results.some((hit) => hit.title === "Luna"), JSON.stringify(drinSearch.data));

const ownerSearch = await get("/api/search?q=Aron", owner);
check("Pronari nuk sheh kafshët e të tjerëve", ownerSearch.status === 200 && ownerSearch.data.results.length === 0, JSON.stringify(ownerSearch.data));

const ownSearch = await get("/api/search?q=Luna", owner);
check("Pronari sheh kafshën e vet", ownSearch.status === 200 && ownSearch.data.results.some((hit) => hit.title === "Luna"), JSON.stringify(ownSearch.data));

const superSearch = await get("/api/search?q=Luna", superAdmin);
check("Super admin nuk kërkon kartela klinike", superSearch.status === 200 && superSearch.data.results.length === 0, JSON.stringify(superSearch.data));

const financeCreate = await post("/api/appointments", finance, {
  patientId: "x",
  vetId: "y",
  startsAt: new Date().toISOString(),
  reason: "Provë",
});
check("Financa nuk krijon takim", financeCreate.status === 403, String(financeCreate.status));

const receptionPay = await post("/api/invoices/missing/pay", reception, {});
check("Recepsioni nuk miraton pagesë", receptionPay.status === 403, String(receptionPay.status));

const superClinic = await get("/api/clinic", superAdmin);
check("Super admin nuk lexon konfigurimin klinik si staf", superClinic.status === 403, String(superClinic.status));

const lunaClinic = await get("/api/clinic", luna);
check("Admin i Lunës lexon vetëm klinikën e vet", lunaClinic.status === 200 && lunaClinic.data.clinic?.slug === "luna", lunaClinic.data.clinic?.slug);

const drinClinic = await get("/api/clinic", drin);
check("Mjeku i Drinit nuk lexon konfigurimin e klinikës", drinClinic.status === 403, String(drinClinic.status));

const financeExport = await get("/api/patients/export", finance);
check("Financa nuk eksporton kafshët", financeExport.status === 403, String(financeExport.status));

const receptionExport = await get("/api/patients/export", reception);
check("Recepsioni nuk eksporton kafshët", receptionExport.status === 403, String(receptionExport.status));

const lunaExport = await fetch(`${base}/api/patients/export`, { headers: { cookie: luna } });
check("Admin i Lunës eksporton kafshët", lunaExport.status === 200, String(lunaExport.status));

const lunaChip = await get("/api/search?q=99100", luna);
const lunaPatientId = lunaChip.data.results?.find((hit) => hit.type === "Pacient")?.id;
check("Kërkimi gjen mikroçipin", Boolean(lunaPatientId), JSON.stringify(lunaChip.data));

if (lunaPatientId) {
  const crossPatch = await fetch(`${base}/api/patients/${lunaPatientId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", cookie: drin, "Sec-Fetch-Site": "same-origin" },
    body: JSON.stringify({ name: "Hack" }),
  });
  check("Drin nuk ndryshon kartelën e Lunës", crossPatch.status === 404, String(crossPatch.status));

  const record = await post(`/api/patients/${lunaPatientId}/records`, luna, {
    kind: "NOTE",
    title: "Shënim izolimi",
    body: "Provë versionimi",
  });
  check("Admin krijon shënim klinik", record.status === 200 && record.data.record?.id, JSON.stringify(record.data));
  if (record.data.record?.id) {
    const patched = await fetch(`${base}/api/records/${record.data.record.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: luna, "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({ title: "Shënim i ndryshuar", body: "Version i dytë" }),
    });
    const patchedData = await patched.json();
    check("Ndryshimi ruan versionin", patched.status === 200 && patchedData.record?.version === 2, JSON.stringify(patchedData));
    const archived = await fetch(`${base}/api/records/${record.data.record.id}`, {
      method: "DELETE",
      headers: { cookie: luna, "Sec-Fetch-Site": "same-origin" },
    });
    const archivedData = await archived.json();
    check("Kartela arkivohet pa u fshirë", archived.status === 200 && archivedData.archived === true, JSON.stringify(archivedData));
  }
}

const ownerWait = await get("/api/waiting-room", owner);
check("Pronari nuk sheh sallën e pritjes së klinikës", ownerWait.status === 403, String(ownerWait.status));

const financeWait = await get("/api/waiting-room", finance);
check("Financa nuk sheh sallën e pritjes", financeWait.status === 403, String(financeWait.status));

const lunaWait = await get("/api/waiting-room", luna);
check("Admin i Lunës sheh sallën e pritjes", lunaWait.status === 200 && Array.isArray(lunaWait.data.appointments), JSON.stringify(lunaWait.data).slice(0, 180));

const monitor = await fetch(`${base}/salla/sala_luna_pritje`);
const monitorHtml = await monitor.text();
check("Monitori publik hapet pa hyrje", monitor.status === 200, String(monitor.status));
check("Monitori nuk tregon pronarin", !monitorHtml.includes("Ana Leka") && !monitorHtml.includes("+355"), "të dhëna private");

const overlapPatients = await get("/api/search?q=Klea", luna);
const overlapPatientId = overlapPatients.data.results?.find((hit) => hit.type === "Pacient")?.id;
const live = lunaWait.data.appointments?.[0];
if (overlapPatientId && live?.vetId && live?.startsAt) {
  const conflict = await post("/api/appointments", reception, {
    patientId: overlapPatientId,
    vetId: live.vetId,
    startsAt: live.startsAt,
    reason: "Provë mbivendosje",
  });
  check("Mbivendosja e takimit refuzohet", conflict.status === 409, String(conflict.status));
}

const drinWait = await get("/api/waiting-room", drin);
check("Drin nuk sheh pacientët e sallës së Lunës", drinWait.status === 200 && !(drinWait.data.appointments ?? []).some((item) => item.patientName === "Nala"), JSON.stringify(drinWait.data).slice(0, 180));

const publicQr = await fetch(`${base}/kafsha/qr_luna_luna_1`);
check("QR publik hapet pa hyrje", publicQr.status === 200, String(publicQr.status));
const publicHtml = await publicQr.text();
check("QR publik nuk tregon mikroçipin", !publicHtml.includes("99100"), "mikrochip leaked");

const chartNoAuth = await fetch(`${base}/pacientet/${lunaPatientId ?? "missing"}`, { redirect: "manual" });
check("Kartela e plotë kërkon hyrje", chartNoAuth.status === 307 || chartNoAuth.status === 302, String(chartNoAuth.status));

const vet = await login("arben.kola@luna.vet");
const lunaPatients = await get("/api/search?q=Luna", luna);
const clinicalPatientId = lunaPatients.data.results?.find((hit) => hit.type === "Pacient")?.id;

const receptionVisit = await post("/api/visits", reception, { patientId: clinicalPatientId, complaint: "Provë recepsioni" });
check("Recepsioni nuk hap vizitë mjekësore", receptionVisit.status === 403, String(receptionVisit.status));

const ownerRx = await post("/api/prescriptions", owner, {
  patientId: clinicalPatientId,
  issue: true,
  items: [{ medication: "Provë", dose: "1", form: "tabletë", frequency: "1 herë", duration: "1 ditë", instructions: "Provë" }],
});
check("Pronari nuk lëshon recetë", ownerRx.status === 403, String(ownerRx.status));

if (clinicalPatientId) {
  const draft = await post("/api/visits", vet, { patientId: clinicalPatientId, visitType: "Konsultë", complaint: "Provë klinike izolimi" });
  check("Veterineri hap vizitë draft pa diagnozë", draft.status === 200 && draft.data.visit?.status === "DRAFT" && draft.data.visit?.diagnosis === "", JSON.stringify(draft.data).slice(0, 180));
  const visitId = draft.data.visit?.id;
  if (visitId) {
    const cross = await fetch(`${base}/api/visits/${visitId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: drin, "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({ complaint: "Hack" }),
    });
    check("Drin nuk ndryshon vizitën e Lunës", cross.status === 404, String(cross.status));

    const early = await post(`/api/visits/${visitId}/finalize`, vet, {});
    check("Finalizimi kërkon diagnozë të shkruar", early.status === 400, String(early.status));

    const saved = await fetch(`${base}/api/visits/${visitId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: vet, "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({ diagnosis: "Diagnozë e shkruar nga veterineri", treatment: "Plan i shkruar nga veterineri", soapSubjective: "Ankesë" }),
    });
    check("Drafti ruhet automatikisht", saved.status === 200, String(saved.status));

    const finalized = await post(`/api/visits/${visitId}/finalize`, vet, {});
    check("Veterineri finalizon vizitën", finalized.status === 200 && finalized.data.visit?.status === "FINALIZED", JSON.stringify(finalized.data).slice(0, 160));

    const silent = await fetch(`${base}/api/visits/${visitId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: vet, "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({ diagnosis: "Ndryshim i fshehtë" }),
    });
    check("Vizita e finalizuar nuk ndryshohet në heshtje", silent.status === 409, String(silent.status));

    const addendum = await post(`/api/visits/${visitId}/addenda`, vet, { body: "Shtesë e dokumentuar për korrigjim." });
    check("Korrigjimi ruhet si shtesë", addendum.status === 200 && addendum.data.addendum?.id, JSON.stringify(addendum.data).slice(0, 120));

    const missingDose = await post("/api/prescriptions", vet, {
      patientId: clinicalPatientId,
      visitId,
      issue: true,
      items: [{ medication: "Provë", form: "tabletë", frequency: "1 herë", duration: "1 ditë", instructions: "Provë" }],
    });
    check("Receta pa dozë refuzohet", missingDose.status === 400, String(missingDose.status));

    const rx = await post("/api/prescriptions", vet, {
      patientId: clinicalPatientId,
      visitId,
      issue: true,
      items: [{ medication: "Provë", dose: "5 mg", form: "tabletë", frequency: "çdo 12 orë", duration: "3 ditë", instructions: "Me ushqim" }],
    });
    check("Veterineri lëshon recetë me dozë të vetën", rx.status === 200 && rx.data.prescription?.status === "ISSUED", JSON.stringify(rx.data).slice(0, 140));
    if (rx.data.prescription?.id) {
      const pdf = await fetch(`${base}/api/prescriptions/${rx.data.prescription.id}/pdf`, { headers: { cookie: vet } });
      check("PDF e recetës lëshohet për stafin", pdf.status === 200 && (pdf.headers.get("content-type") ?? "").includes("pdf"), String(pdf.status));
      const ownerPdf = await fetch(`${base}/api/prescriptions/${rx.data.prescription.id}/pdf`, { headers: { cookie: owner } });
      check("Pronari nuk shkarkon recetën e stafit", ownerPdf.status === 403, String(ownerPdf.status));
      const drinPdf = await fetch(`${base}/api/prescriptions/${rx.data.prescription.id}/pdf`, { headers: { cookie: drin } });
      check("Drin nuk shkarkon recetën e Lunës", drinPdf.status === 404, String(drinPdf.status));
    }
  }
}

const unapprovedPlan = await post("/api/vaccine-plans", vet, { patientId: clinicalPatientId, protocolId: "missing" });
check("Plani i vaksinimit nuk gjenerohet pa skemë", unapprovedPlan.status === 404 || unapprovedPlan.status === 400, String(unapprovedPlan.status));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Izolimi dhe autorizimi kaluan.");
