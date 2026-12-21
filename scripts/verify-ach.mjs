// Sanity-checks the NACHA generator: node --experimental-strip-types scripts/verify-ach.mjs
import assert from "node:assert/strict";
import { generateNachaFile, isValidRoutingNumber, maskAchPreview } from "../src/lib/ach.ts";

const settings = {
  companyName: "Orange Data Tech",
  companyId: "1000000001",
  immediateOrigin: "1000000001",
  bankName: "Sandbox Bank NA",
  bankRoutingNumber: "021000021",
  fundingAccountNumber: "9900000001",
  fundingAccountType: "checking",
  entryDescription: "PAYROLL",
  includeOffset: true,
};

const entries = [
  { name: "Asha Verma", routingNumber: "011401533", accountNumber: "9900001000", accountType: "checking", amountCents: 123456, individualId: "ODT1001" },
  { name: "Ravi Kumar", routingNumber: "091000019", accountNumber: "9900001137", accountType: "savings", amountCents: 98765, individualId: "ODT1002" },
  { name: "Meera Iyer", routingNumber: "121000358", accountNumber: "9900001274", accountType: "checking", amountCents: 250000, individualId: "ODT1003" },
];

for (const routing of ["021000021", "011401533", "091000019", "121000358", "322271627"]) {
  assert.ok(isValidRoutingNumber(routing), `${routing} should be valid`);
}
assert.ok(!isValidRoutingNumber("123456789"));

const result = generateNachaFile({
  settings,
  entries,
  effectiveDate: "2026-12-23",
  createdAt: new Date(2026, 11, 22, 9, 30),
  descriptiveDate: "DEC25",
});

const lines = result.content.split("\r\n").filter(Boolean);
assert.equal(lines.length % 10, 0, "file is blocked in tens");
for (const line of lines) assert.equal(line.length, 94, `bad length: ${line}`);

const types = lines.map((line) => line[0]);
assert.equal(types[0], "1");
assert.equal(types[1], "5");
assert.equal(types.filter((t) => t === "6").length, 4, "3 credits + 1 offset");
assert.equal(types[6], "8");
assert.equal(types[7], "9");

const total = entries.reduce((sum, e) => sum + e.amountCents, 0);
assert.equal(result.totalCreditCents, total);
assert.equal(result.totalDebitCents, total, "offset balances credits");

const control = lines[6];
assert.equal(Number(control.slice(32, 44)), total, "batch credit total");
assert.equal(Number(control.slice(20, 32)), total, "batch debit total");
const hash = [...entries.map((e) => e.routingNumber), settings.bankRoutingNumber]
  .reduce((sum, r) => sum + Number(r.slice(0, 8)), 0) % 10_000_000_000;
assert.equal(Number(control.slice(10, 20)), hash, "entry hash");
assert.equal(lines[7].slice(0, 7), "9000001", "file control: 1 batch");
assert.equal(Number(lines[7].slice(13, 21)), 4, "file control entry count");

const preview = maskAchPreview(result.content);
assert.ok(!preview.includes("9900001000"), "account numbers must be masked in previews");

console.log(result.content);
console.log("ACH checks passed:", { records: result.recordCount, entries: result.entryCount, credits: total / 100 });
