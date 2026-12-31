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

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Izolimi dhe autorizimi kaluan.");
