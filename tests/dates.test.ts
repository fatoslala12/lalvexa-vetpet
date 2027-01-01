import assert from "node:assert/strict";
import test from "node:test";
import { formatAlbanianDateInput, parseAlbanianDate, parseAlbanianDateTime, parseAlbanianTime } from "../src/lib/albanian-date.ts";

test("data shqipe lexohet si ditë.muaj.vit", () => {
  assert.equal(parseAlbanianDate("01.01.2027"), "2027-01-01");
  assert.equal(parseAlbanianDate("2027-01-01"), "2027-01-01");
  assert.equal(formatAlbanianDateInput("2027-01-01"), "01.01.2027");
  assert.equal(parseAlbanianDate("31.02.2027"), null);
});

test("ora dhe data ruhen në formatin e formularit", () => {
  assert.equal(parseAlbanianTime("9:05"), "09:05");
  assert.equal(parseAlbanianDateTime("01.01.2027 11:30"), "2027-01-01T11:30");
  assert.equal(parseAlbanianDateTime("2027-01-01T11:30"), "2027-01-01T11:30");
});
