// Logic test for salary setup + pay run gating:
//   node --import ./scripts/alias-loader.mjs --experimental-strip-types scripts/verify-salary-flow.mjs
import assert from "node:assert/strict";

const { employees } = await import("../src/lib/data.ts");
const salary = await import("../src/lib/salary-structures.ts");
const payroll = await import("../src/lib/payroll.ts");
const runs = await import("../src/lib/payroll-runs.ts");

const target = employees[0];
const companyId = target.companyId;
const maker = { id: "u-maker", name: "Maker", companyId, email: "m@x", phone: "", role: "payroll_admin", roles: ["payroll_admin"], employeeId: "x" };
const checker = { ...maker, id: "u-checker", name: "Checker", role: "payroll_approver", roles: ["payroll_approver"] };

const rows = salary.listSalaryRows(companyId);
assert.ok(rows.length > 0, "company has salary rows");
assert.ok(rows.every((row) => row.verification.state === "unverified"), "nothing verified at the start");
assert.ok(salary.salaryHold(target.id), "unverified salary is on hold");

// A pay run cannot be approved while salaries are unverified.
const run = runs.createRun(maker, "2026-02");
assert.throws(() => runs.approveRun(checker, run.id), /not verified|pending change/);

// Maker proposes, checker verifies the rest.
const pay = target.compensation;
const before = payroll.payslips.find((s) => s.employeeId === target.id && s.month === "2026-02").netPay;
const revision = salary.proposeRevision(maker, {
  employeeId: target.id,
  basic: pay.basic + 10000,
  hra: pay.hra,
  specialAllowance: pay.specialAllowance,
  monthlyTds: pay.monthlyTds,
  monthlyPt: pay.monthlyPt,
  effectiveMonth: "2026-02",
  reason: "Annual increment",
});
assert.equal(revision.status, "pending");
assert.throws(() => salary.proposeRevision(maker, { employeeId: target.id, basic: 1, hra: 0, specialAllowance: 0, monthlyTds: 0, monthlyPt: 0, effectiveMonth: "2026-02", reason: "again again" }), /already has a salary change/);
assert.throws(() => salary.reviewRevision(maker, revision.id, "approve", ""), /different approver/, "maker cannot approve own change");
assert.throws(() => salary.verifyEmployee(checker, target.id), /pending salary change/);

salary.reviewRevision(checker, revision.id, "approve", "");
payroll.rebuildPayslips();
const after = payroll.payslips.find((s) => s.employeeId === target.id && s.month === "2026-02").netPay;
assert.ok(after > before, `net pay should rise (${before} -> ${after})`);
const dec = payroll.payslips.find((s) => s.employeeId === target.id && s.month === "2026-01").netPay;
assert.ok(dec > 0, "other months still computed");
assert.equal(salary.verificationFor(target.id).state, "verified", "approving verifies the new structure");

// Rejecting needs a note and keeps pay unchanged.
const other = employees.find((e) => e.companyId === companyId && e.id !== target.id);
const second = salary.proposeRevision(maker, {
  employeeId: other.id,
  basic: other.compensation.basic + 500,
  hra: other.compensation.hra,
  specialAllowance: other.compensation.specialAllowance,
  monthlyTds: other.compensation.monthlyTds,
  monthlyPt: other.compensation.monthlyPt,
  effectiveMonth: "2026-03",
  reason: "Market correction",
});
assert.throws(() => salary.reviewRevision(checker, second.id, "reject", ""), /explaining why/);
salary.reviewRevision(checker, second.id, "reject", "Not budgeted");
assert.equal(salary.listRevisions(companyId).find((r) => r.id === second.id).status, "rejected");

// Multi-role: payroll staff are also employees. Nobody may verify or change their own pay.
const { demoAccounts } = await import("../src/lib/data.ts");
const { can, canApplyLeave } = await import("../src/lib/permissions/engine.ts");
const { assignManagedRoles } = await import("../src/lib/users.ts");
const piyush = demoAccounts.find((a) => a.email === "piyush.bijwey@orangedatatech.com");
const preet = demoAccounts.find((a) => a.email === "preet.hora@orangedatatech.com");
assert.deepEqual([...piyush.roles].sort(), ["employee", "payroll_admin"], "Piyush holds two roles");
assert.equal(piyush.role, "payroll_admin", "primary role is the highest ranked");
assert.ok(can(piyush.roles, "payroll", "edit"), "payroll rights from Payroll Admin");
assert.ok(can(piyush.roles, "leave", "create"), "self-service leave from Employee");
assert.ok(canApplyLeave(["payroll_admin"]), "Payroll Admin alone applies for own leave through My Workspace");

assert.throws(() => salary.proposeRevision(piyush, { employeeId: piyush.employeeId, basic: 99999, hra: 1, specialAllowance: 1, monthlyTds: 0, monthlyPt: 0, effectiveMonth: "2026-04", reason: "self raise" }), /your own salary/);
assert.throws(() => salary.verifyEmployee(preet, preet.employeeId), /your own salary/);
const before2 = salary.verificationFor(preet.employeeId).state;
salary.verifyAll(preet);
assert.equal(salary.verificationFor(preet.employeeId).state, before2, "verify-all skips the caller's own salary");
assert.notEqual(salary.verificationFor(piyush.employeeId).state, "unverified", "others were verified by Preet");
salary.verifyEmployee(piyush, preet.employeeId); // a colleague can verify it
assert.equal(salary.verificationFor(preet.employeeId).state, "verified");

// Roles that break maker-checker cannot be combined; harmless combinations can.
const shikha = demoAccounts.find((a) => a.email === "shikha.somani@orangedatatech.com");
assert.throws(() => assignManagedRoles(shikha, { userId: piyush.id, roles: ["payroll_admin", "payroll_approver"] }), /cannot be held by the same person/);
const updated = assignManagedRoles(shikha, { userId: piyush.id, roles: ["payroll_admin", "employee", "leave_admin"] });
assert.equal(updated.roles.length, 3);
assignManagedRoles(shikha, { userId: piyush.id, roles: ["payroll_admin", "employee"] });

// Verify everyone else, then the pay run can be approved by a different person.
const count = salary.verifyAll(checker);
assert.ok(count >= 0);
assert.equal(salary.listSalaryRows(companyId).filter((r) => r.verification.state !== "verified").length, 0);

assert.throws(() => runs.approveRun(maker, run.id), /different approver/, "preparer cannot approve the run");
runs.approveRun(checker, run.id);
assert.equal(runs.runDetail(run.id, companyId).status, "approved");

// Rest of the lifecycle: sandbox bank data -> ACH file -> sent -> released.
runs.loadSampleAchData(maker);
assert.equal(runs.settingsIssues(companyId).length, 0, "sample data completes ACH setup");
const ach = runs.generateAchForRun(checker, run.id);
assert.ok(ach, "ACH generated");
const file = runs.achDownload(checker, run.id);
const lines = file.content.trimEnd().split(/\r?\n/);
assert.ok(lines.every((line) => line.length === 94), "every NACHA record is 94 chars");
assert.equal(lines.length % 10, 0, "file padded to a multiple of 10 lines");
assert.equal(runs.runDetail(run.id, companyId).status, "ach_generated");
assert.throws(() => runs.releaseRun(checker, run.id, "BANK-OK"), /sent to the bank/, "cannot release before sending");
runs.markSentToBank(maker, run.id, "UPLOAD-123");
assert.throws(() => runs.cancelRun(maker, run.id, "oops"), /already sent/, "cannot cancel after sending");
runs.releaseRun(checker, run.id, "BANK-OK-1");
assert.equal(runs.runDetail(run.id, companyId).status, "released");

// A cancelled run unlocks its month again.
const feb = runs.createRun(maker, "2026-01");
runs.cancelRun(maker, feb.id, "Wrong month");
assert.equal(runs.runDetail(feb.id, companyId).status, "cancelled");

console.log("Salary flow checks passed.", { netBefore: before, netAfter: after, verifiedInBulk: count });
