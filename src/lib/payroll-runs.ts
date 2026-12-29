import { createHash } from "node:crypto";
import {
  generateNachaFile,
  isBusinessDay,
  isValidAccountNumber,
  isValidRoutingNumber,
  maskAchPreview,
  nextBusinessDay,
  toIsoDate,
  validateAchEntry,
  validateAchSettings,
  type AchAccountType,
  type AchSettings,
} from "@/lib/ach";
import { findCompany } from "@/lib/companies";
import { COMPANY, employees, findEmployee } from "@/lib/data";
import { payslips, rebuildPayslips } from "@/lib/payroll";
import { recoverLoansForMonth } from "@/lib/workplace";
import { salaryHold } from "@/lib/salary-structures";
import type { AuthUser } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type RunStatus =
  | "draft"
  | "approved"
  | "ach_generated"
  | "sent_to_bank"
  | "released"
  | "cancelled";

export type RunItem = {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  payslipId: string;
  netPay: number;
};

export type RunEvent = {
  at: string;
  byId: string;
  byName: string;
  action: string;
  note?: string;
};

type StoredAchFile = {
  fileName: string;
  generatedAt: string;
  generatedById: string;
  generatedByName: string;
  effectiveDate: string;
  sha256: string;
  entryCount: number;
  recordCount: number;
  totalCreditCents: number;
  totalDebitCents: number;
  includesOffset: boolean;
  includedEmployeeIds: string[];
  excluded: { employeeId: string; employeeName: string; reason: string }[];
  /** Full NACHA text. Never sent to the browser except through the download route. */
  content: string;
};

export type PayrollRun = {
  id: string;
  companyId: string;
  month: string;
  payPeriod: string;
  status: RunStatus;
  createdAt: string;
  createdById: string;
  createdByName: string;
  items: RunItem[];
  approvedAt?: string;
  approvedById?: string;
  approvedByName?: string;
  ach?: StoredAchFile;
  bankSubmission?: { at: string; byName: string; reference: string };
  release?: { at: string; byName: string; confirmationRef: string };
  cancelledReason?: string;
  events: RunEvent[];
};

export type EmployeeAchAccount = {
  routingNumber: string;
  accountNumber: string;
  accountType: AchAccountType;
  updatedAt: string;
  updatedById: string;
};

export class PayrollRunError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/* ------------------------------------------------------------------ */
/* State + persistence snapshot                                        */
/* ------------------------------------------------------------------ */

let runs: PayrollRun[] = [];
let achSettingsByCompany: Record<string, AchSettings> = {};
let bankByEmployee: Record<string, EmployeeAchAccount> = {};
let runSeq = 1;

export type PayrollRunsSnapshot = {
  runSeq: number;
  runs: PayrollRun[];
  achSettingsByCompany: Record<string, AchSettings>;
  bankByEmployee: Record<string, EmployeeAchAccount>;
};

export function snapshotPayrollRuns(): PayrollRunsSnapshot {
  return {
    runSeq,
    runs: structuredClone(runs),
    achSettingsByCompany: structuredClone(achSettingsByCompany),
    bankByEmployee: structuredClone(bankByEmployee),
  };
}

export function restorePayrollRuns(snapshot: Partial<PayrollRunsSnapshot>) {
  if (typeof snapshot.runSeq === "number") runSeq = snapshot.runSeq;
  if (snapshot.runs) runs = structuredClone(snapshot.runs);
  if (snapshot.achSettingsByCompany) achSettingsByCompany = structuredClone(snapshot.achSettingsByCompany);
  if (snapshot.bankByEmployee) bankByEmployee = structuredClone(snapshot.bankByEmployee);
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function now() {
  return new Date().toISOString();
}

function addEvent(run: PayrollRun, user: Pick<AuthUser, "id" | "name">, action: string, note?: string) {
  run.events.push({ at: now(), byId: user.id, byName: user.name, action, ...(note ? { note } : {}) });
}

function requireRun(id: string, companyId: string) {
  const run = runs.find((row) => row.id === id && row.companyId === companyId);
  if (!run) throw new PayrollRunError(404, "NOT_FOUND", "Pay run not found.");
  return run;
}

function companyEmployees(companyId: string) {
  return employees.filter((employee) => employee.companyId === companyId);
}

function maskTail(value: string) {
  return value.length <= 4 ? value : `${"•".repeat(value.length - 4)}${value.slice(-4)}`;
}

function toCents(amount: number) {
  return Math.round(amount * 100);
}

/* ------------------------------------------------------------------ */
/* ACH originator settings                                             */
/* ------------------------------------------------------------------ */

export type MaskedAchSettings = Omit<AchSettings, "fundingAccountNumber"> & {
  fundingAccountMasked: string;
};

function defaultSettings(companyId: string): AchSettings {
  const tenant = findCompany(companyId);
  return {
    companyName: (tenant?.legalName ?? COMPANY.legalName).slice(0, 16),
    companyId: "",
    immediateOrigin: "",
    bankName: "",
    bankRoutingNumber: "",
    fundingAccountNumber: "",
    fundingAccountType: "checking",
    entryDescription: "PAYROLL",
    includeOffset: true,
  };
}

export function getAchSettings(companyId: string): AchSettings {
  return achSettingsByCompany[companyId] ?? defaultSettings(companyId);
}

export function maskSettings(settings: AchSettings): MaskedAchSettings {
  const { fundingAccountNumber, ...rest } = settings;
  return { ...rest, fundingAccountMasked: fundingAccountNumber ? maskTail(fundingAccountNumber) : "" };
}

export function settingsIssues(companyId: string) {
  return validateAchSettings(getAchSettings(companyId));
}

export function saveAchSettings(
  companyId: string,
  input: Partial<AchSettings>,
): AchSettings {
  const current = getAchSettings(companyId);
  const clean = (value: unknown, fallback: string) =>
    typeof value === "string" ? value.trim() : fallback;

  const next: AchSettings = {
    companyName: clean(input.companyName, current.companyName).slice(0, 16),
    companyId: clean(input.companyId, current.companyId).toUpperCase(),
    immediateOrigin: clean(input.immediateOrigin, current.immediateOrigin),
    bankName: clean(input.bankName, current.bankName),
    bankRoutingNumber: clean(input.bankRoutingNumber, current.bankRoutingNumber),
    // Leaving the funding account blank keeps the stored value.
    fundingAccountNumber:
      typeof input.fundingAccountNumber === "string" && input.fundingAccountNumber.trim()
        ? input.fundingAccountNumber.replace(/\s+/g, "")
        : current.fundingAccountNumber,
    fundingAccountType:
      input.fundingAccountType === "savings" || input.fundingAccountType === "checking"
        ? input.fundingAccountType
        : current.fundingAccountType,
    entryDescription: clean(input.entryDescription, current.entryDescription).slice(0, 10),
    includeOffset: typeof input.includeOffset === "boolean" ? input.includeOffset : current.includeOffset,
  };

  if (next.bankRoutingNumber && !isValidRoutingNumber(next.bankRoutingNumber)) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Bank routing number is not a valid 9-digit ABA number.");
  }
  if (next.fundingAccountNumber && !isValidAccountNumber(next.fundingAccountNumber)) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Funding account number must be 4-17 digits.");
  }
  if (next.immediateOrigin && !/^\d{10}$/.test(next.immediateOrigin)) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Immediate origin must be exactly 10 digits.");
  }
  if (next.companyId && !/^[A-Z0-9]{10}$/.test(next.companyId)) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Company ID must be exactly 10 letters or digits.");
  }

  achSettingsByCompany[companyId] = next;
  return next;
}

/* ------------------------------------------------------------------ */
/* Employee bank details                                               */
/* ------------------------------------------------------------------ */

export type BankStatus =
  | { state: "ok"; routingMasked: string; accountMasked: string; accountType: AchAccountType }
  | { state: "missing"; reason: string }
  | { state: "invalid"; reason: string };

export function bankStatusFor(employeeId: string): BankStatus {
  const account = bankByEmployee[employeeId];
  if (!account) return { state: "missing", reason: "No ACH bank details on file." };
  if (!isValidRoutingNumber(account.routingNumber)) {
    return { state: "invalid", reason: "Routing number fails the ABA checksum." };
  }
  if (!isValidAccountNumber(account.accountNumber)) {
    return { state: "invalid", reason: "Account number must be 4-17 digits." };
  }
  return {
    state: "ok",
    routingMasked: `${account.routingNumber.slice(0, 4)}•••••`,
    accountMasked: maskTail(account.accountNumber),
    accountType: account.accountType,
  };
}

export function saveEmployeeBank(
  actor: Pick<AuthUser, "id" | "companyId">,
  input: { employeeId: string; routingNumber: string; accountNumber: string; accountType: string },
) {
  const employee = findEmployee(input.employeeId);
  if (!employee || employee.companyId !== actor.companyId) {
    throw new PayrollRunError(404, "NOT_FOUND", "Employee not found in your company.");
  }
  const routingNumber = String(input.routingNumber ?? "").replace(/\s+/g, "");
  const accountNumber = String(input.accountNumber ?? "").replace(/\s+/g, "");
  if (!isValidRoutingNumber(routingNumber)) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Routing number must be a valid 9-digit ABA number.");
  }
  if (!isValidAccountNumber(accountNumber)) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Account number must be 4-17 digits.");
  }
  if (input.accountType !== "checking" && input.accountType !== "savings") {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Account type must be checking or savings.");
  }
  bankByEmployee[employee.id] = {
    routingNumber,
    accountNumber,
    accountType: input.accountType,
    updatedAt: now(),
    updatedById: actor.id,
  };
  return bankStatusFor(employee.id);
}

export function listEmployeeBanks(companyId: string) {
  return companyEmployees(companyId)
    .map((employee) => ({
      employeeId: employee.id,
      employeeCode: employee.employeeCode,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      bank: bankStatusFor(employee.id),
    }))
    .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}

/** Sandbox-only helper so the flow can be tried end to end without real bank data. */
const SAMPLE_ROUTING = ["021000021", "011401533", "091000019", "121000358", "322271627"];

export function loadSampleAchData(actor: Pick<AuthUser, "id" | "companyId">) {
  const companyId = actor.companyId;
  const settings = getAchSettings(companyId);
  if (validateAchSettings(settings).length) {
    achSettingsByCompany[companyId] = {
      ...settings,
      companyId: "1000000001",
      immediateOrigin: "1000000001",
      bankName: "Sandbox Bank NA",
      bankRoutingNumber: "021000021",
      fundingAccountNumber: "9900000001",
      fundingAccountType: "checking",
      entryDescription: settings.entryDescription || "PAYROLL",
      includeOffset: true,
    };
  }

  let filled = 0;
  companyEmployees(companyId).forEach((employee, index) => {
    if (bankByEmployee[employee.id]) return;
    bankByEmployee[employee.id] = {
      routingNumber: SAMPLE_ROUTING[index % SAMPLE_ROUTING.length],
      accountNumber: `99${String(1_000_000 + index * 137).padStart(8, "0")}`,
      accountType: index % 4 === 0 ? "savings" : "checking",
      updatedAt: now(),
      updatedById: actor.id,
    };
    filled += 1;
  });
  return { employeesFilled: filled };
}

/* ------------------------------------------------------------------ */
/* Pay runs                                                            */
/* ------------------------------------------------------------------ */

export function availableMonths(companyId: string) {
  const ids = new Set(companyEmployees(companyId).map((employee) => employee.id));
  const months = new Map<string, string>();
  for (const slip of payslips) {
    if (ids.has(slip.employeeId)) months.set(slip.month, slip.payPeriod);
  }
  return [...months.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, payPeriod]) => ({
      month,
      payPeriod,
      hasActiveRun: runs.some(
        (run) => run.companyId === companyId && run.month === month && run.status !== "cancelled",
      ),
    }));
}

export function totalNet(run: PayrollRun) {
  return run.items.reduce((sum, item) => sum + item.netPay, 0);
}

export type RunSummary = {
  id: string;
  month: string;
  payPeriod: string;
  status: RunStatus;
  employees: number;
  totalNet: number;
  createdAt: string;
  createdByName: string;
};

export function summarize(run: PayrollRun): RunSummary {
  return {
    id: run.id,
    month: run.month,
    payPeriod: run.payPeriod,
    status: run.status,
    employees: run.items.length,
    totalNet: totalNet(run),
    createdAt: run.createdAt,
    createdByName: run.createdByName,
  };
}

export function listRuns(companyId: string) {
  return runs
    .filter((run) => run.companyId === companyId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(summarize);
}

/** True when a pay run for this month is still open (anything except cancelled). */
export function monthHasActiveRun(companyId: string, month: string) {
  return runs.some(
    (run) => run.companyId === companyId && run.month === month && run.status !== "cancelled",
  );
}

export type RunDetail = RunSummary & {
  items: (RunItem & { bank: BankStatus; salaryHold: string | null })[];
  salaryHoldCount: number;
  approvedByName?: string;
  approvedAt?: string;
  ach?: Omit<StoredAchFile, "content"> & { preview: string };
  bankSubmission?: PayrollRun["bankSubmission"];
  release?: PayrollRun["release"];
  cancelledReason?: string;
  events: RunEvent[];
  readyCount: number;
  blockedCount: number;
};

export function runDetail(id: string, companyId: string): RunDetail {
  const run = requireRun(id, companyId);
  const items = run.items.map((item) => ({
    ...item,
    bank: bankStatusFor(item.employeeId),
    salaryHold: run.status === "draft" ? salaryHold(item.employeeId) : null,
  }));
  const { content, ...achMeta } = run.ach ?? ({} as StoredAchFile);
  return {
    ...summarize(run),
    items,
    salaryHoldCount: items.filter((item) => item.salaryHold).length,
    approvedByName: run.approvedByName,
    approvedAt: run.approvedAt,
    ach: run.ach ? { ...achMeta, preview: maskAchPreview(content) } : undefined,
    bankSubmission: run.bankSubmission,
    release: run.release,
    cancelledReason: run.cancelledReason,
    events: run.events,
    readyCount: items.filter((item) => item.bank.state === "ok" && item.netPay > 0).length,
    blockedCount: items.filter((item) => item.bank.state !== "ok" || item.netPay <= 0).length,
  };
}

export function createRun(user: AuthUser, month: string) {
  const company = companyEmployees(user.companyId);
  const slips = payslips.filter(
    (slip) => slip.month === month && company.some((employee) => employee.id === slip.employeeId),
  );
  if (!slips.length) {
    throw new PayrollRunError(400, "NO_PAYSLIPS", "No processed payslips exist for that month.");
  }
  if (runs.some((run) => run.companyId === user.companyId && run.month === month && run.status !== "cancelled")) {
    throw new PayrollRunError(409, "RUN_EXISTS", "An active pay run already exists for that month.");
  }

  const run: PayrollRun = {
    id: `run-${String(runSeq++).padStart(4, "0")}`,
    companyId: user.companyId,
    month,
    payPeriod: slips[0].payPeriod,
    status: "draft",
    createdAt: now(),
    createdById: user.id,
    createdByName: user.name,
    items: slips
      .map((slip) => ({
        employeeId: slip.employeeId,
        employeeCode: slip.employeeCode,
        employeeName: slip.employeeName,
        payslipId: slip.id,
        netPay: slip.netPay,
      }))
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName)),
    events: [],
  };
  addEvent(run, user, "created", `${run.items.length} payslips added for ${run.payPeriod}`);
  runs.push(run);
  return run;
}

export function approveRun(user: AuthUser, id: string) {
  const run = requireRun(id, user.companyId);
  if (run.status !== "draft") {
    throw new PayrollRunError(409, "INVALID_STATE", "Only a draft pay run can be approved.");
  }
  if (run.createdById === user.id) {
    throw new PayrollRunError(
      403,
      "SEPARATION_OF_DUTIES",
      "A different approver must approve this pay run. The person who prepared it cannot approve it.",
    );
  }
  const held = run.items
    .map((item) => ({ item, reason: salaryHold(item.employeeId) }))
    .filter((row) => row.reason);
  if (held.length) {
    const names = held.slice(0, 3).map((row) => row.item.employeeName).join(", ");
    throw new PayrollRunError(
      422,
      "SALARY_NOT_VERIFIED",
      `${held.length} employee${held.length === 1 ? "" : "s"} cannot be paid yet because their salary is not verified or has a pending change (${names}${held.length > 3 ? ", …" : ""}). Resolve them under Salary setup first.`,
    );
  }
  run.status = "approved";
  run.approvedAt = now();
  run.approvedById = user.id;
  run.approvedByName = user.name;
  addEvent(run, user, "approved");
  return run;
}

export function generateAchForRun(user: AuthUser, id: string, effectiveDateInput?: string) {
  const run = requireRun(id, user.companyId);
  if (run.status !== "approved" && run.status !== "ach_generated") {
    throw new PayrollRunError(409, "INVALID_STATE", "The pay run must be approved before an ACH file can be created.");
  }

  const settings = getAchSettings(user.companyId);
  const settingsProblems = validateAchSettings(settings);
  if (settingsProblems.length) {
    throw new PayrollRunError(422, "ACH_SETTINGS_INCOMPLETE", settingsProblems[0]);
  }

  const effectiveDate = effectiveDateInput || nextBusinessDay();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) || !isBusinessDay(effectiveDate)) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Effective date must be a weekday in YYYY-MM-DD format.");
  }
  if (effectiveDate <= toIsoDate(new Date())) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Effective date must be after today so the bank can process it.");
  }

  const entries: Parameters<typeof generateNachaFile>[0]["entries"] = [];
  const excluded: { employeeId: string; employeeName: string; reason: string }[] = [];

  for (const item of run.items) {
    const status = bankStatusFor(item.employeeId);
    if (status.state !== "ok") {
      excluded.push({ employeeId: item.employeeId, employeeName: item.employeeName, reason: status.reason });
      continue;
    }
    const account = bankByEmployee[item.employeeId];
    const amountCents = toCents(item.netPay);
    const problem = validateAchEntry({
      routingNumber: account.routingNumber,
      accountNumber: account.accountNumber,
      amountCents,
    });
    if (problem) {
      excluded.push({ employeeId: item.employeeId, employeeName: item.employeeName, reason: problem });
      continue;
    }
    entries.push({
      name: item.employeeName,
      routingNumber: account.routingNumber,
      accountNumber: account.accountNumber,
      accountType: account.accountType,
      amountCents,
      individualId: item.employeeCode,
    });
  }

  if (!entries.length) {
    throw new PayrollRunError(422, "NO_PAYABLE_ENTRIES", "No employee has valid bank details, so there is nothing to put in the file.");
  }

  const createdAt = new Date();
  const result = generateNachaFile({
    settings,
    entries,
    effectiveDate,
    createdAt,
    descriptiveDate: run.payPeriod.toUpperCase().replace(/\s+/g, "").slice(0, 6),
    batchNumber: 1,
  });

  const stamp = `${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, "0")}${String(createdAt.getDate()).padStart(2, "0")}-${String(createdAt.getHours()).padStart(2, "0")}${String(createdAt.getMinutes()).padStart(2, "0")}`;
  const includedEmployeeIds = run.items
    .filter((item) => !excluded.some((row) => row.employeeId === item.employeeId))
    .map((item) => item.employeeId);

  run.ach = {
    fileName: `PAYROLL_${run.month.replace("-", "")}_${run.id}_${stamp}.ach`,
    generatedAt: createdAt.toISOString(),
    generatedById: user.id,
    generatedByName: user.name,
    effectiveDate,
    sha256: createHash("sha256").update(result.content).digest("hex"),
    entryCount: result.entryCount,
    recordCount: result.recordCount,
    totalCreditCents: result.totalCreditCents,
    totalDebitCents: result.totalDebitCents,
    includesOffset: settings.includeOffset,
    includedEmployeeIds,
    excluded,
    content: result.content,
  };
  run.status = "ach_generated";
  addEvent(
    run,
    user,
    "ach_generated",
    `${includedEmployeeIds.length} payments, effective ${effectiveDate}${excluded.length ? `, ${excluded.length} excluded` : ""}`,
  );
  return run;
}

export function achDownload(user: AuthUser, id: string) {
  const run = requireRun(id, user.companyId);
  if (!run.ach) {
    throw new PayrollRunError(409, "NO_FILE", "No ACH file has been generated for this pay run yet.");
  }
  addEvent(run, user, "ach_downloaded", run.ach.fileName);
  return { fileName: run.ach.fileName, content: run.ach.content };
}

export function markSentToBank(user: AuthUser, id: string, reference: string) {
  const run = requireRun(id, user.companyId);
  if (run.status !== "ach_generated") {
    throw new PayrollRunError(409, "INVALID_STATE", "Generate the ACH file before marking it as sent to the bank.");
  }
  const ref = reference.trim();
  if (!ref) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Enter the bank upload or batch reference.");
  }
  run.status = "sent_to_bank";
  run.bankSubmission = { at: now(), byName: user.name, reference: ref.slice(0, 80) };
  addEvent(run, user, "sent_to_bank", ref.slice(0, 80));
  return run;
}

export function releaseRun(user: AuthUser, id: string, confirmationRef: string) {
  const run = requireRun(id, user.companyId);
  if (run.status !== "sent_to_bank") {
    throw new PayrollRunError(409, "INVALID_STATE", "The file must be sent to the bank before the pay run can be released.");
  }
  const ref = confirmationRef.trim();
  if (!ref) {
    throw new PayrollRunError(400, "VALIDATION_ERROR", "Enter the bank confirmation reference.");
  }
  run.status = "released";
  run.release = { at: now(), byName: user.name, confirmationRef: ref.slice(0, 80) };
  addEvent(run, user, "released", ref.slice(0, 80));
  recoverLoansForMonth(user.companyId, run.month);
  rebuildPayslips();
  return run;
}

export function cancelRun(user: AuthUser, id: string, reason: string) {
  const run = requireRun(id, user.companyId);
  if (run.status === "released" || run.status === "cancelled") {
    throw new PayrollRunError(409, "INVALID_STATE", "This pay run can no longer be cancelled.");
  }
  if (run.status === "sent_to_bank") {
    throw new PayrollRunError(
      409,
      "INVALID_STATE",
      "The file was already sent to the bank. Ask the bank to recall it before cancelling.",
    );
  }
  run.status = "cancelled";
  run.cancelledReason = reason.trim().slice(0, 200) || "No reason given";
  addEvent(run, user, "cancelled", run.cancelledReason);
  return run;
}
