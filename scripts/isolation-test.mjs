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
const lunaPatientId = lunaChip.data.results?.find((hit) => (hit.type === "Kafshë" || hit.type === "Mikroçip"))?.id;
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
const overlapPatientId = overlapPatients.data.results?.find((hit) => (hit.type === "Kafshë" || hit.type === "Mikroçip"))?.id;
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
const clinicalPatientId = lunaPatients.data.results?.find((hit) => (hit.type === "Kafshë" || hit.type === "Mikroçip"))?.id;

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

const ownerHospital = await post("/api/hospitalizations", owner, { patientId: clinicalPatientId, reason: "Provë pronari" });
check("Pronari nuk pranon kafshë në stacionar", ownerHospital.status === 403, String(ownerHospital.status));

const labTech = await login("lab.luna@luna.vet");
const labStay = await post("/api/hospitalizations", labTech, { patientId: clinicalPatientId, reason: "Provë laboratori" });
check("Laboratori nuk pranon hospitalizim", labStay.status === 403, String(labStay.status));

async function patch(path, cookie, body) {
  const response = await fetch(`${base}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", cookie, "Sec-Fetch-Site": "same-origin" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

if (clinicalPatientId) {
  const incomplete = await post("/api/surgeries", vet, {
    patientId: clinicalPatientId,
    procedureName: "Provë",
    plannedAt: new Date().toISOString(),
  });
  check("Kirurgjia pa kirurg refuzohet", incomplete.status === 400, String(incomplete.status));

  const clinic = await get("/api/clinic", luna);
  const surgeonId = clinic.data.clinic?.users?.find((item) => item.email === "arben.kola@luna.vet")?.id;
  const surgery = await post("/api/surgeries", vet, {
    patientId: clinicalPatientId,
    surgeonId,
    procedureName: "Sterilizim prove",
    plannedAt: new Date().toISOString(),
  });
  check("Veterineri planifikon ndërhyrjen", surgery.status === 200 && surgery.data.surgery?.id, JSON.stringify(surgery.data).slice(0, 140));
  const surgeryId = surgery.data.surgery?.id;
  if (surgeryId) {
    const early = await patch(`/api/surgeries/${surgeryId}`, vet, { status: "IN_PROGRESS" });
    check("Ndërhyrja nuk nis pa checklist dhe pëlqim", early.status === 409, String(early.status));
    const cross = await patch(`/api/surgeries/${surgeryId}`, drin, { operativeReport: "Hack" });
    check("Drin nuk ndryshon kirurgjinë e Lunës", cross.status === 404, String(cross.status));
    const started = await patch(`/api/surgeries/${surgeryId}`, vet, {
      status: "IN_PROGRESS",
      checklistIdentity: true,
      checklistProcedure: true,
      checklistConsent: true,
      checklistAnesthesia: true,
      checklistEquipment: true,
      ownerConsentName: "Ana Leka",
      preopAssessment: "Kafsha e qëndrueshme.",
      anesthesiaNotes: "Protokoll i shkruar nga veterineri.",
    });
    check("Kirurgu nis ndërhyrjen pas checklist-it", started.status === 200 && started.data.surgery?.status === "IN_PROGRESS", JSON.stringify(started.data).slice(0, 140));
  }

  const cage = await post("/api/cages", luna, { name: "Kafaz prove", capacity: 1 });
  check("Administratori shton kafaz", cage.status === 200 && cage.data.cage?.id, JSON.stringify(cage.data).slice(0, 120));
  const cageId = cage.data.cage?.id;
  const admit = await post("/api/hospitalizations", vet, { patientId: clinicalPatientId, cageId, reason: "Vëzhgim prove" });
  check("Veterineri pranon kafshën në stacionar", admit.status === 200 && admit.data.stay?.id, JSON.stringify(admit.data).slice(0, 140));
  const stayId = admit.data.stay?.id;
  if (stayId) {
    const otherPatient = (await get("/api/search?q=Nala", luna)).data.results?.find((hit) => (hit.type === "Kafshë" || hit.type === "Mikroçip"))?.id;
    if (otherPatient && cageId) {
      const full = await post("/api/hospitalizations", vet, { patientId: otherPatient, cageId, reason: "Kapacitet prove" });
      check("Kafazi i plotë refuzon pranim tjetër", full.status === 409, String(full.status));
    }
    const dose = await post(`/api/hospitalizations/${stayId}/care`, vet, {
      kind: "administration",
      medication: "Infuzion",
      quantity: 12,
      unit: "ml",
    });
    check("Administrimi ruan personin, sasinë dhe kohën", dose.status === 200 && dose.data.administration?.administeredById && dose.data.administration?.quantity && dose.data.administration?.administeredAt, JSON.stringify(dose.data).slice(0, 180));
    const moved = await patch(`/api/hospitalizations/${stayId}`, vet, { status: "MONITORING" });
    check("Tabela e hospitalizimit lëviz kartën", moved.status === 200 && moved.data.stay?.status === "MONITORING", JSON.stringify(moved.data).slice(0, 120));
    const crossStayPatch = await patch(`/api/hospitalizations/${stayId}`, drin, { status: "DISCHARGED" });
    check("Drin nuk lëviz hospitalizimin e Lunës", crossStayPatch.status === 404, String(crossStayPatch.status));
  }

  const test = await post("/api/lab/tests", labTech, { name: "Urea prove", category: "BIOCHEMISTRY", unit: "mg/dL", species: "DOG", low: 10, high: 40 });
  check("Laboratori konfiguron analizë", test.status === 200 && test.data.test?.id, JSON.stringify(test.data).slice(0, 120));
  const order = await post("/api/lab/orders", vet, { patientId: clinicalPatientId, testId: test.data.test?.id });
  check("Veterineri kërkon analizë", order.status === 200 && order.data.order?.id, JSON.stringify(order.data).slice(0, 120));
  const orderId = order.data.order?.id;
  if (orderId) {
    const collected = await patch(`/api/lab/orders/${orderId}`, labTech, { action: "collect" });
    check("Mostra merr barkod", collected.status === 200 && String(collected.data.order?.barcode ?? "").startsWith("LV-"), JSON.stringify(collected.data).slice(0, 140));
    const resulted = await patch(`/api/lab/orders/${orderId}`, labTech, { action: "result", results: [{ analyte: "Urea", value: "55", unit: "mg/dL" }] });
    check("Rezultati merr flamurin sipas species", resulted.status === 200 && resulted.data.order?.results?.[0]?.flag === "E lartë", JSON.stringify(resulted.data).slice(0, 180));
    const labApprove = await patch(`/api/lab/orders/${orderId}`, labTech, { action: "approve" });
    check("Laboranti nuk miraton rezultatin", labApprove.status === 403, String(labApprove.status));
    const approved = await patch(`/api/lab/orders/${orderId}`, luna, { action: "approve" });
    check("Personeli i autorizuar miraton rezultatin", approved.status === 200 && approved.data.order?.status === "APPROVED", JSON.stringify(approved.data).slice(0, 140));
    const pdf = await fetch(`${base}/api/lab/orders/${orderId}/pdf`, { headers: { cookie: luna } });
    check("PDF e laboratorit lëshohet pas miratimit", pdf.status === 200 && (pdf.headers.get("content-type") ?? "").includes("pdf"), String(pdf.status));
    const ownerPdf = await fetch(`${base}/api/lab/orders/${orderId}/pdf`, { headers: { cookie: owner } });
    check("Pronari nuk shkarkon PDF e laboratorit", ownerPdf.status === 403, String(ownerPdf.status));
    const drinPdf = await fetch(`${base}/api/lab/orders/${orderId}/pdf`, { headers: { cookie: drin } });
    check("Drin nuk shkarkon PDF e Lunës", drinPdf.status === 404, String(drinPdf.status));
    const locked = await patch(`/api/lab/orders/${orderId}`, labTech, { action: "result", results: [{ analyte: "Urea", value: "12", unit: "mg/dL" }] });
    check("Rezultati i miratuar nuk ndryshohet", locked.status === 409, String(locked.status));
  }

  const imaging = await post("/api/imaging", vet, {
    patientId: clinicalPatientId,
    modality: "ULTRASOUND",
    examinedAt: new Date().toISOString(),
    report: "Raport i shkruar nga veterineri.",
  });
  check("Veterineri ruan ekografinë", imaging.status === 200 && imaging.data.study?.id, JSON.stringify(imaging.data).slice(0, 140));
  if (imaging.data.study?.id) {
    const crossImage = await patch(`/api/imaging/${imaging.data.study.id}`, drin, { report: "Hack" });
    check("Drin nuk ndryshon imazherinë e Lunës", crossImage.status === 404, String(crossImage.status));
  }
}

async function page(path, cookie) {
  const response = await fetch(`${base}${path}`, { headers: { cookie } });
  return { status: response.status, text: await response.text() };
}

const pharmacist = await login("farmaci.luna@luna.vet");
const ownerStock = await post("/api/inventory", owner, { name: "Provë", sku: "X-1", category: "OTHER", quantity: 1, purchasePrice: 1, priceAll: 2 });
check("Pronari nuk krijon produkt magazine", ownerStock.status === 403, String(ownerStock.status));
const receptionMove = await post("/api/inventory/movements", reception, { itemId: "x", kind: "OUT", quantity: 1, reason: "Provë recepsioni" });
check("Recepsioni nuk lëviz magazinën", receptionMove.status === 403, String(receptionMove.status));
const barcode = await get("/api/inventory?barcode=2001001001001", pharmacist);
check("Farmacisti lexon produktin me barkod", barcode.status === 200 && barcode.data.item?.sku === "MED-ANT-01", JSON.stringify(barcode.data).slice(0, 140));
const drinBarcode = await get("/api/inventory?barcode=2001001001001", drin);
check("Drin nuk lexon barkodin e Lunës", drinBarcode.status === 403 || drinBarcode.status === 404, String(drinBarcode.status));
const pharmacyPage = await page("/farmacia", pharmacist);
check("Farmacia sinjalizon stokun minimal dhe skadencat", pharmacyPage.status === 200 && pharmacyPage.text.includes("Fashë sterile") && pharmacyPage.text.includes("Skaduar") && pharmacyPage.text.includes("30 ditë"), String(pharmacyPage.status));

const vaccineScan = await get("/api/inventory?barcode=2001001001004", pharmacist);
const expiredOut = await post("/api/inventory/movements", pharmacist, {
  itemId: vaccineScan.data.item?.id,
  kind: "OUT",
  quantity: 6,
  reason: "Provë loti të skaduar",
});
check("Loti i skaduar bllokohet kur sasia e vlefshme nuk mjafton", expiredOut.status === 409, String(expiredOut.status));

const foodScan = await get("/api/inventory?barcode=2001001001003", pharmacist);
const foodBefore = Number(foodScan.data.item?.quantity);
const sale = await post("/api/pos", pharmacist, { lines: [{ itemId: foodScan.data.item?.id, quantity: 1 }] });
const foodAfter = await get("/api/inventory?barcode=2001001001003", pharmacist);
check("POS e Pet Shop krijon faturë dhe zbret stokun", sale.status === 200 && sale.data.invoice?.number && Number(foodAfter.data.item?.quantity) === foodBefore - 1, JSON.stringify({ sale: sale.data, qty: foodAfter.data.item?.quantity }).slice(0, 160));
const drinPos = await post("/api/pos", drin, { lines: [{ itemId: foodScan.data.item?.id, quantity: 1 }] });
check("Klinika pa Pet Shop nuk shet në POS", drinPos.status === 403, String(drinPos.status));

const clinicInfo = await get("/api/clinic", luna);
const branches = clinicInfo.data.clinic?.branches ?? [];
const bandage = await get("/api/inventory?barcode=2001001001002", pharmacist);
const bandageLot = bandage.data.item?.lots?.[0];
const otherBranch = branches.find((branch) => branch.id !== bandageLot?.branchId);
if (bandageLot && otherBranch) {
  const transfer = await post("/api/inventory/transfers", pharmacist, {
    itemId: bandage.data.item.id,
    lotId: bandageLot.id,
    fromBranchId: bandageLot.branchId,
    toBranchId: otherBranch.id,
    quantity: 1,
    reason: "Transferim prove ndërmjet degëve",
  });
  check("Transferimi ndërmjet degëve kalon", transfer.status === 200, JSON.stringify(transfer.data).slice(0, 120));
  const adjusted = await post("/api/inventory/adjust", pharmacist, {
    lotId: bandageLot.id,
    countedQty: 4,
    reason: "Korrigjim i dokumentuar prove",
  });
  check("Korrigjimi i dokumentuar ruhet", adjusted.status === 200, JSON.stringify(adjusted.data).slice(0, 120));
}

const supplierId = barcode.data.item?.supplierId;
if (supplierId && barcode.data.item?.id) {
  const order = await post("/api/purchases", pharmacist, {
    supplierId,
    lines: [{ itemId: barcode.data.item.id, quantity: 2, unitCost: 1100, lotNumber: "ANT-FURN", expiresAt: "2027-06-01" }],
  });
  const received = order.data.order?.id ? await post(`/api/purchases/${order.data.order.id}/receive`, pharmacist, {}) : { status: 0, data: {} };
  check("Porosia e furnizimit merret në magazinë", order.status === 200 && received.status === 200, JSON.stringify({ order: order.status, received: received.status }));
}

const count = await post("/api/counts", pharmacist, { note: "Inventarizim fizik prove" });
const countLines = count.data.count?.lines ?? [];
const posted = count.data.count?.id && countLines.length > 0
  ? await post(`/api/counts/${count.data.count.id}`, pharmacist, {
      lines: countLines.map((line) => ({ id: line.id, countedQty: Number(line.countedQty) })),
    })
  : { status: 0, data: {} };
check("Inventarizimi fizik postohet", count.status === 200 && posted.status === 200, JSON.stringify({ count: count.status, posted: posted.status, lines: countLines.length }));

if (clinicalPatientId && barcode.data.item?.id) {
  const draft = await post("/api/visits", vet, { patientId: clinicalPatientId, visitType: "Konsultë", complaint: "Provë magazine vizite" });
  if (draft.data.visit?.id) {
    const charge = await post(`/api/visits/${draft.data.visit.id}/charges`, vet, { kind: "PRODUCT", inventoryItemId: barcode.data.item.id, quantity: 1 });
    check("Produkti i vizitës zbret lotin me FEFO", charge.status === 200 && String(charge.data.charge?.lotSummary ?? "").includes("ANT-2401"), JSON.stringify(charge.data).slice(0, 160));
    const billed = await post(`/api/visits/${draft.data.visit.id}/invoice`, vet, {});
    check("Konsumi i vizitës lidhet me faturën", billed.status === 200 && billed.data.invoice?.id, JSON.stringify(billed.data).slice(0, 120));
  }
}

const ownerFinance = await fetch(`${base}/faturat`, { headers: { cookie: owner }, redirect: "manual" });
const ownerFinanceText = ownerFinance.status === 200 ? await ownerFinance.text() : "";
check("Pronari nuk hap financat e klinikës", ownerFinance.status !== 200 || !ownerFinanceText.includes("Katalogu i shërbimeve"), String(ownerFinance.status));

const unpaidPage = await fetch(`${base}/faturat`, { headers: { cookie: finance } });
const unpaidText = await unpaidPage.text();
check("Financa hap modulin financiar", unpaidPage.status === 200 && unpaidText.includes("Detyrimet e hapura"), String(unpaidPage.status));

const receptionDiscount = await post("/api/invoices/missing/discount", reception, { discountAmount: 100, reason: "Provë zbritjeje" });
check("Recepsioni nuk jep zbritje", receptionDiscount.status === 403, String(receptionDiscount.status));
const fiscal = await post("/api/fiscalization", finance, {});
check("Fiskalizimi mbetet i bllokuar pa integrim të autorizuar", fiscal.status === 409, String(fiscal.status));

const estimate = await post("/api/estimates", finance, {
  clientId: (await get("/api/search?q=Ana", finance)).data.results?.find((hit) => hit.type === "Pronar")?.id,
  validUntil: "2027-01-20",
  lines: [{ description: "Kontroll klinik", quantity: 1, unitPrice: 2500, taxRate: 0 }],
});
check("Financa krijon preventiv", estimate.status === 200 && estimate.data.estimate?.number, JSON.stringify(estimate.data).slice(0, 140));
if (estimate.data.estimate?.id) {
  const pdf = await fetch(`${base}/api/estimates/${estimate.data.estimate.id}/pdf`, { headers: { cookie: finance } });
  check("PDF e preventivit lëshohet", pdf.status === 200 && (pdf.headers.get("content-type") ?? "").includes("pdf"), String(pdf.status));
  const converted = await post(`/api/estimates/${estimate.data.estimate.id}/convert`, finance, {});
  check("Preventivi kthehet në draft fature", converted.status === 200 && converted.data.invoice?.status === "DRAFT", JSON.stringify(converted.data).slice(0, 140));
  if (converted.data.invoice?.id) {
    const issued = await post(`/api/invoices/${converted.data.invoice.id}/issue`, finance, {});
    const partial = issued.status === 200
      ? await post(`/api/invoices/${converted.data.invoice.id}/pay`, finance, { amount: 1000, method: "CARD" })
      : { status: 0, data: {} };
    check("Pagesa e pjesshme ruan detyrimin", partial.status === 200 && partial.data.invoice?.status === "ISSUED", JSON.stringify(partial.data).slice(0, 140));
    const invoicePdf = await fetch(`${base}/api/invoices/${converted.data.invoice.id}/pdf`, { headers: { cookie: finance } });
    const invoiceText = invoicePdf.status === 200 ? "pdf" : "";
    check("PDF e faturës së brendshme lëshohet", invoicePdf.status === 200 && invoiceText === "pdf", String(invoicePdf.status));
  }
}

const drinFinance = await post("/api/estimates", drin, {
  clientId: "missing",
  validUntil: "2027-01-20",
  lines: [{ description: "Provë", quantity: 1, unitPrice: 100 }],
});
check("Drin nuk krijon preventiv me klient të Lunës", drinFinance.status === 403 || drinFinance.status === 404, String(drinFinance.status));

const lunaPublic = await fetch(`${base}/api/public/booking/luna`);
const lunaPublicData = await lunaPublic.json().catch(() => ({}));
check("Faqja publike e Lunës hapet", lunaPublic.status === 200 && lunaPublicData.clinic?.slug === "luna", String(lunaPublic.status));
check("Rezervimi publik nuk nxjerr klinikën tjetër", !(lunaPublicData.clinic?.services ?? []).some((service) => String(service.name).includes("Drin")), JSON.stringify(lunaPublicData.clinic?.name));

const drinPublic = await fetch(`${base}/api/public/booking/drin`);
const drinPublicData = await drinPublic.json().catch(() => ({}));
check("Faqja publike e Drinit është e ndarë", drinPublic.status === 200 && drinPublicData.clinic?.slug === "drin" && drinPublicData.clinic?.name !== lunaPublicData.clinic?.name, String(drinPublic.status));

const badInvite = await fetch(`${base}/ftesa/token-i-pavlefshem`);
const badInviteText = await badInvite.text();
check("Ftesa e pavlefshme nuk hap portal", badInvite.status === 200 && badInviteText.includes("nuk është e vlefshme"), String(badInvite.status));

const aronHit = (await get("/api/search?q=Aron", luna)).data.results?.find((hit) => hit.title === "Aron");
const stolenPet = aronHit?.id
  ? await fetch(`${base}/portali/kafshet/${aronHit.id}`, { headers: { cookie: owner }, redirect: "manual" })
  : { status: 0, text: async () => "" };
const stolenPetText = stolenPet.status ? await stolenPet.text() : "";
check(
  "Pronari nuk hap kafshën e tjetrit me ID",
  (stolenPet.status === 404 || stolenPet.status === 200) && !stolenPetText.includes("Aron") && stolenPetText.includes("404"),
  `${stolenPet.status} ${stolenPetText.includes("Aron")}`,
);

const ownerPortal = await fetch(`${base}/portali`, { headers: { cookie: owner } });
const ownerPortalText = ownerPortal.status === 200 ? await ownerPortal.text() : "";
check("Pronari hap portalin e vet", ownerPortal.status === 200 && ownerPortalText.includes("Mirë se erdhe") && ownerPortalText.includes("Luna"), String(ownerPortal.status));

const staffPortal = await fetch(`${base}/portali`, { headers: { cookie: luna }, redirect: "manual" });
const staffPortalText = staffPortal.status === 200 ? await staffPortal.text() : "";
check(
  "Stafi nuk hyn në portalin e pronarit",
  staffPortal.status === 307 || staffPortal.status === 303 || staffPortal.status === 302 || (staffPortal.status === 200 && staffPortalText.includes("NEXT_REDIRECT") && staffPortalText.includes("/paneli") && !staffPortalText.includes("Mirë se erdhe")),
  String(staffPortal.status),
);

const foreignRx = await fetch(`${base}/api/portal/prescriptions/missing/pdf`, { headers: { cookie: owner } });
check("Pronari nuk shkarkon recetë me ID të huaj", foreignRx.status === 404, String(foreignRx.status));

const ownerBook = await post("/api/portal/bookings", owner, {
  patientId: aronHit?.id ?? "missing",
  preferredAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
  reason: "Provë rezervimi",
});
check("Pronari nuk rezervon për kafshën e tjetrit", ownerBook.status === 404, String(ownerBook.status));

const lunaClient = (await get("/api/search?q=Gentian", luna)).data.results?.find((hit) => hit.type === "Pronar");
const inviteOther = await post("/api/portal/invites", drin, { clientId: lunaClient?.id ?? "missing" });
check("Drin nuk fton pronarin e Lunës", inviteOther.status === 404 || inviteOther.status === 403, String(inviteOther.status));

const otherInvoice = (await get("/api/search?q=VL-2026-0002", finance)).data.results?.find((hit) => hit.type === "Faturë");
const stolenInvoice = otherInvoice?.id
  ? await fetch(`${base}/api/invoices/${otherInvoice.id}/pdf`, { headers: { cookie: owner } })
  : { status: 0 };
check("Pronari nuk shkarkon faturën e tjetrit", stolenInvoice.status === 404, String(stolenInvoice.status));

const ownerDashboard = await get("/api/dashboard", owner);
check("Pronari nuk hap panelin e stafit", ownerDashboard.status === 403, String(ownerDashboard.status));

const lunaDashboard = await get("/api/dashboard", luna);
check("Paneli i Lunës vjen nga databaza", lunaDashboard.status === 200 && Array.isArray(lunaDashboard.data.kpis) && lunaDashboard.data.kpis.length > 0 && typeof lunaDashboard.data.kpis[0].value === "number", JSON.stringify(lunaDashboard.data.kpis?.slice?.(0, 1)));

const financeDashboard = await get("/api/dashboard", finance);
check("Financa sheh treguesit e veta", financeDashboard.status === 200 && financeDashboard.data.kpis.every((kpi) => ["revenue", "payments", "unpaid", "openInvoices", "expenses", "cash"].includes(kpi.key)), JSON.stringify(financeDashboard.data.kpis?.map?.((kpi) => kpi.key)));

const ownerTasks = await get("/api/tasks", owner);
check("Pronari nuk sheh detyrat e stafit", ownerTasks.status === 403, String(ownerTasks.status));

const createdTask = await post("/api/tasks", luna, { title: "Detyrë izolimi", description: "Provë", priority: "NORMAL" });
const foreignTask = createdTask.data.task?.id
  ? await patch(`/api/tasks/${createdTask.data.task.id}`, drin, { status: "DONE" })
  : { status: 0 };
check("Drin nuk ndryshon detyrën e Lunës", foreignTask.status === 404, String(foreignTask.status));

const ownerAssistant = await post("/api/assistant", owner, { kind: "SEARCH", text: "Luna", authorized: true });
check("Pronari nuk përdor asistentin e stafit", ownerAssistant.status === 403, String(ownerAssistant.status));

const assistantNoAuth = await post("/api/assistant", luna, { kind: "SEARCH", text: "Luna", authorized: false });
check("Asistenti kërkon autorizim", assistantNoAuth.status === 400, String(assistantNoAuth.status));

const assistantSearch = await post("/api/assistant", luna, { kind: "SEARCH", text: "Drini", authorized: true, allowExternal: true });
check("Asistenti nuk kërkon jashtë klinikës", assistantSearch.status === 200 && !String(assistantSearch.data.output ?? "").includes("Drini") && String(assistantSearch.data.output ?? "").includes("Sugjerim"), JSON.stringify(assistantSearch.data));

const ownerClinicExport = await fetch(`${base}/api/reports/export?format=csv`, { headers: { cookie: owner } });
check("Pronari nuk eksporton raportet e klinikës", ownerClinicExport.status === 403, String(ownerClinicExport.status));

const financeClinicExport = await fetch(`${base}/api/reports/export?format=csv`, { headers: { cookie: finance } });
const financeClinicCsv = financeClinicExport.status === 200 ? await financeClinicExport.text() : "";
check("Financa eksporton CSV nga databaza", financeClinicExport.status === 200 && financeClinicCsv.includes("Lloji"), String(financeClinicExport.status));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Izolimi dhe autorizimi kaluan.");
