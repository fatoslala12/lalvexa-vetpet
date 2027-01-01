import assert from "node:assert/strict";
import test from "node:test";
import { auditFacts } from "../src/lib/audit-facts";

test("audit facts translate payment details", () => {
  const facts = auditFacts({ amount: 1000, method: "CARD", payment: "MP-2027-0010" });
  assert.deepEqual(facts, [
    { label: "Shuma", value: "1 000 ALL" },
    { label: "Mënyra", value: "Kartë" },
    { label: "Mandati", value: "MP-2027-0010" },
  ]);
});

test("audit facts translate subscription details", () => {
  const facts = auditFacts({ plan: "professional", status: "ACTIVE", seats: 12 });
  assert.deepEqual(facts, [
    { label: "Plani", value: "Professional" },
    { label: "Statusi", value: "Aktiv" },
    { label: "Vendet", value: "12" },
  ]);
});
