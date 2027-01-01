import assert from "node:assert/strict";
import test from "node:test";
import { hrefAllowedByModules, parseModules, planLabel } from "../src/lib/plans.ts";
import { assertSameOrigin } from "../src/lib/csrf.ts";

test("planet e njohura kanë emër të qëndrueshëm", () => {
  assert.equal(planLabel("basic"), "Basic");
  assert.equal(planLabel("Professional"), "Professional");
});

test("modulet e panjohura nuk hyjnë në listë", () => {
  assert.deepEqual(parseModules(["patients", "sekret", "invoices"]), ["patients", "invoices"]);
});

test("pa listë modulesh klinika mban të gjitha modulet", () => {
  assert.equal(parseModules(null).includes("lab"), true);
});

test("faqja e laboratorit mbyllet kur moduli mungon", () => {
  assert.equal(hrefAllowedByModules("/laboratori", ["patients"]), false);
  assert.equal(hrefAllowedByModules("/pacientet/abc", ["patients"]), true);
  assert.equal(hrefAllowedByModules("/cilesimet", ["patients"]), true);
});

test("kërkesa nga një faqe e huaj refuzohet", () => {
  const foreign = new Request("https://example.test/api", { headers: { "sec-fetch-site": "cross-site" } });
  const local = new Request("https://example.test/api", { headers: { "sec-fetch-site": "same-origin" } });
  assert.equal(assertSameOrigin(foreign), false);
  assert.equal(assertSameOrigin(local), true);
});
