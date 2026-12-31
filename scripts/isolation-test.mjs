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

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Izolimi dhe autorizimi kaluan.");
