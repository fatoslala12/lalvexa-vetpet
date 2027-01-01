const base = process.env.APP_URL ?? "http://127.0.0.1:43147";
const password = process.env.DEMO_PASSWORD;
if (!password) {
  console.error("DEMO_PASSWORD mungon.");
  process.exit(1);
}

function cookieFrom(response) {
  return (response.headers.getSetCookie?.() ?? []).map((item) => item.split(";")[0]).join("; ");
}

async function login(email) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" },
    body: JSON.stringify({ email, password }),
  });
  return { status: response.status, cookie: cookieFrom(response) };
}

async function get(path, cookie) {
  const response = await fetch(`${base}${path}`, { headers: cookie ? { cookie } : {} });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

const failures = [];
function check(name, ok, detail) {
  if (!ok) failures.push(`${name}: ${detail}`);
  console.log(`${ok ? "OK" : "FAIL"} ${name}`);
}

const admin = await login("admin@lalvexa.al");
const luna = await login("elira.hoxha@luna.vet");
const drin = await login("bledar.shala@drin.vet");
const owner = await login("ana.leka@luna.vet");
const finance = await login("finance.luna@luna.vet");
const lab = await login("lab.luna@luna.vet");

check("super admin hyn", admin.status === 200, String(admin.status));
check("admin i Luna hyn", luna.status === 200, String(luna.status));
check("mjeku i Drinit hyn", drin.status === 200, String(drin.status));
check("pronari hyn", owner.status === 200, String(owner.status));

const lunaClinic = await get("/api/clinic", luna.cookie);
const drinClinic = await get("/api/clinic", drin.cookie);
check("Luna lexon klinikën e vet", lunaClinic.status === 200 && lunaClinic.data.clinic?.slug === "luna", String(lunaClinic.data.clinic?.slug));
check("Drin nuk lexon konfigurimin e klinikës", drinClinic.status === 403, String(drinClinic.status));

const lunaSearch = await get("/api/search?q=Drini", luna.cookie);
check("Luna nuk gjen pacientin e Drinit", lunaSearch.status === 200 && (lunaSearch.data.results ?? []).length === 0, JSON.stringify(lunaSearch.data));

const ownerSearch = await get("/api/search?q=Luna", owner.cookie);
check("pronari sheh vetëm kafshën e vet", ownerSearch.status === 200 && (ownerSearch.data.results ?? []).some((hit) => hit.title === "Luna"), JSON.stringify(ownerSearch.data));

const financeInventory = await get("/api/inventory", finance.cookie);
check("financieri nuk hap inventarin", financeInventory.status === 403, String(financeInventory.status));

const lunaInventory = await get("/api/inventory", luna.cookie);
check("administratori kalon autorizimin e inventarit", lunaInventory.status === 400, String(lunaInventory.status));

const financeExport = await fetch(`${base}/api/invoices/export`, { headers: { cookie: finance.cookie } });
check("financieri eksporton faturat", financeExport.status === 200, String(financeExport.status));

const labExport = await fetch(`${base}/api/invoices/export`, { headers: { cookie: lab.cookie } });
check("laboranti nuk eksporton faturat", labExport.status === 403, String(labExport.status));

const platform = await get("/api/platform/clinics", luna.cookie);
check("admin i klinikës nuk hap platformat", platform.status === 403, String(platform.status));

const plans = await get("/api/platform/plans", admin.cookie);
check("super admin sheh tre planet", plans.status === 200 && (plans.data.plans ?? []).length >= 3, String(plans.status));

const clinics = await get("/api/platform/clinics", admin.cookie);
check("super admin sheh të dy klinikat", clinics.status === 200 && (clinics.data.clinics ?? []).length >= 2, String(clinics.status));

const cross = await fetch(`${base}/api/staff`, {
  method: "POST",
  headers: { "Content-Type": "application/json", cookie: luna.cookie, "Sec-Fetch-Site": "cross-site" },
  body: JSON.stringify({ fullName: "Provë", email: "prove@luna.vet", password: "password1", role: "VET" }),
});
check("CSRF refuzohet", cross.status === 403, String(cross.status));

const health = await get("/api/health");
check("health", health.status === 200 && health.data.ok === true, String(health.status));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("ACCESS_OK");
