import { employees, findEmployee } from "@/lib/data";
import type { AuthUser, Compensation, Employee } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type SalaryInput = {
  basic: number;
  hra: number;
  specialAllowance: number;
  monthlyTds: number;
  monthlyPt: number;
};

export type RevisionStatus = "pending" | "approved" | "rejected";

export type SalaryRevision = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  status: RevisionStatus;
  /** First pay month (YYYY-MM) the new structure applies to. */
  effectiveMonth: string;
  reason: string;
  before: Compensation;
  after: Compensation;
  proposedAt: string;
  proposedById: string;
  proposedByName: string;
  reviewedAt?: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewNote?: string;
};

type Verification = {
  fingerprint: string;
  at: string;
  byId: string;
  byName: string;
};

export class SalaryError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/* ------------------------------------------------------------------ */
/* State + snapshot                                                    */
/* ------------------------------------------------------------------ */

let revisions: SalaryRevision[] = [];
/** Structure an employee had before their first approved revision. */
let baseByEmployee: Record<string, Compensation> = {};
let verifications: Record<string, Verification> = {};
let revisionSeq = 1;

export type SalaryStructuresSnapshot = {
  revisionSeq: number;
  revisions: SalaryRevision[];
  baseByEmployee: Record<string, Compensation>;
  verifications: Record<string, Verification>;
};

export function snapshotSalaryStructures(): SalaryStructuresSnapshot {
  return {
    revisionSeq,
    revisions: structuredClone(revisions),
    baseByEmployee: structuredClone(baseByEmployee),
    verifications: structuredClone(verifications),
  };
}

export function restoreSalaryStructures(snapshot: Partial<SalaryStructuresSnapshot>) {
  if (typeof snapshot.revisionSeq === "number") revisionSeq = snapshot.revisionSeq;
  if (snapshot.revisions) revisions = structuredClone(snapshot.revisions);
  if (snapshot.baseByEmployee) baseByEmployee = structuredClone(snapshot.baseByEmployee);
  if (snapshot.verifications) verifications = structuredClone(snapshot.verifications);
}

/* ------------------------------------------------------------------ */
/* Salary maths (mirrors the formulas used for the seeded roster)      */
/* ------------------------------------------------------------------ */

export function buildCompensation(input: SalaryInput): Compensation {
  const { basic, hra, specialAllowance, monthlyTds, monthlyPt } = input;
  const monthlyGross = basic + hra + specialAllowance;
  const monthlyPf = Math.round(basic * 0.12);
  const monthlyEmployerPf = monthlyPf;
  const monthlyGratuity = Math.round(basic * 0.0481);
  const monthlyNet = monthlyGross - monthlyPf - monthlyPt - monthlyTds;
  return {
    annualCtc: (monthlyGross + monthlyEmployerPf + monthlyGratuity) * 12,
    monthlyGross,
    basic,
    hra,
    specialAllowance,
    monthlyTds,
    monthlyPf,
    monthlyPt,
    monthlyEmployerPf,
    monthlyGratuity,
    monthlyNet,
  };
}

function fingerprint(pay: Compensation) {
  return [pay.basic, pay.hra, pay.specialAllowance, pay.monthlyTds, pay.monthlyPt].join("|");
}

const MAX_COMPONENT = 10_000_000;

function validateInput(input: SalaryInput) {
  const fields: [keyof SalaryInput, string][] = [
    ["basic", "Basic"],
    ["hra", "HRA"],
    ["specialAllowance", "Special allowance"],
    ["monthlyTds", "TDS"],
    ["monthlyPt", "Professional tax"],
  ];
  for (const [key, label] of fields) {
    const value = input[key];
    if (!Number.isInteger(value) || value < 0 || value > MAX_COMPONENT) {
      throw new SalaryError(400, "VALIDATION_ERROR", `${label} must be a whole number between 0 and ${MAX_COMPONENT.toLocaleString("en-IN")}.`);
    }
  }
  if (input.basic <= 0) {
    throw new SalaryError(400, "VALIDATION_ERROR", "Basic pay must be greater than zero.");
  }
  if (input.monthlyPt > 1000) {
    throw new SalaryError(400, "VALIDATION_ERROR", "Professional tax looks too high. Check the monthly amount.");
  }
  const built = buildCompensation(input);
  if (built.monthlyNet <= 0) {
    throw new SalaryError(400, "VALIDATION_ERROR", "Deductions are larger than gross pay, so net pay would be zero or negative.");
  }
}

/* ------------------------------------------------------------------ */
/* Lookups used by payroll                                             */
/* ------------------------------------------------------------------ */

/** Salary structure that applies to an employee for a pay month (YYYY-MM). */
export function compensationForMonth(employee: Employee, month: string): Compensation {
  const applicable = revisions
    .filter(
      (row) =>
        row.employeeId === employee.id && row.status === "approved" && row.effectiveMonth <= month,
    )
    .sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth) || (a.reviewedAt ?? "").localeCompare(b.reviewedAt ?? ""));
  return applicable.at(-1)?.after ?? baseByEmployee[employee.id] ?? employee.compensation;
}

export type VerificationState = "verified" | "unverified" | "changed";

export function verificationFor(employeeId: string): {
  state: VerificationState;
  byName?: string;
  at?: string;
} {
  const employee = findEmployee(employeeId);
  const record = verifications[employeeId];
  if (!employee?.compensation || !record) return { state: "unverified" };
  if (record.fingerprint !== fingerprint(employee.compensation)) {
    return { state: "changed", byName: record.byName, at: record.at };
  }
  return { state: "verified", byName: record.byName, at: record.at };
}

function pendingFor(employeeId: string) {
  return revisions.find((row) => row.employeeId === employeeId && row.status === "pending");
}

/** Why an employee cannot be paid yet, or null when the salary is ready. */
export function salaryHold(employeeId: string): string | null {
  if (pendingFor(employeeId)) return "A salary change is waiting for review.";
  const state = verificationFor(employeeId).state;
  if (state === "unverified") return "Salary structure has not been verified.";
  if (state === "changed") return "Salary changed after it was last verified.";
  return null;
}

/* ------------------------------------------------------------------ */
/* Company views                                                       */
/* ------------------------------------------------------------------ */

function companyEmployees(companyId: string) {
  return employees.filter((employee) => employee.companyId === companyId && employee.compensation);
}

export type SalaryRow = {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  annualCtc: number;
  monthlyGross: number;
  monthlyNet: number;
  basic: number;
  hra: number;
  specialAllowance: number;
  monthlyTds: number;
  monthlyPt: number;
  verification: ReturnType<typeof verificationFor>;
  pendingRevisionId: string | null;
};

export function listSalaryRows(companyId: string): SalaryRow[] {
  return companyEmployees(companyId)
    .map((employee) => {
      const pay = employee.compensation;
      return {
        employeeId: employee.id,
        employeeCode: employee.employeeCode,
        employeeName: `${employee.firstName} ${employee.lastName}`,
        department: employee.department,
        designation: employee.designation,
        annualCtc: pay.annualCtc,
        monthlyGross: pay.monthlyGross,
        monthlyNet: pay.monthlyNet,
        basic: pay.basic,
        hra: pay.hra,
        specialAllowance: pay.specialAllowance,
        monthlyTds: pay.monthlyTds,
        monthlyPt: pay.monthlyPt,
        verification: verificationFor(employee.id),
        pendingRevisionId: pendingFor(employee.id)?.id ?? null,
      };
    })
    .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}

export function salarySummary(rows: SalaryRow[]) {
  return {
    employees: rows.length,
    verified: rows.filter((row) => row.verification.state === "verified").length,
    needsVerification: rows.filter((row) => row.verification.state !== "verified").length,
    pendingChanges: rows.filter((row) => row.pendingRevisionId).length,
    totalMonthlyGross: rows.reduce((sum, row) => sum + row.monthlyGross, 0),
    totalMonthlyNet: rows.reduce((sum, row) => sum + row.monthlyNet, 0),
    totalAnnualCtc: rows.reduce((sum, row) => sum + row.annualCtc, 0),
  };
}

export function listRevisions(companyId: string) {
  return revisions
    .filter((row) => row.companyId === companyId)
    .sort((a, b) => b.proposedAt.localeCompare(a.proposedAt))
    .slice(0, 50);
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

function now() {
  return new Date().toISOString();
}

function requireEmployee(companyId: string, employeeId: string) {
  const employee = findEmployee(employeeId);
  if (!employee || employee.companyId !== companyId || !employee.compensation) {
    throw new SalaryError(404, "NOT_FOUND", "Employee not found in your company.");
  }
  return employee;
}

/**
 * Conflict of interest: someone who is also an employee (for example Payroll Admin + Employee)
 * must never change or sign off their own pay. Another payroll person has to do it.
 */
function assertNotOwnSalary(user: AuthUser, employeeId: string, verb: string) {
  if (user.employeeId === employeeId) {
    throw new SalaryError(
      403,
      "OWN_SALARY",
      `You cannot ${verb} your own salary. Ask another payroll colleague to do it.`,
    );
  }
}

export function proposeRevision(
  user: AuthUser,
  input: SalaryInput & { employeeId: string; effectiveMonth: string; reason: string },
) {
  assertNotOwnSalary(user, input.employeeId, "change");
  const employee = requireEmployee(user.companyId, input.employeeId);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.effectiveMonth)) {
    throw new SalaryError(400, "VALIDATION_ERROR", "Choose the month the new salary starts (YYYY-MM).");
  }
  const reason = input.reason.trim();
  if (reason.length < 5) {
    throw new SalaryError(400, "VALIDATION_ERROR", "Give a short reason for the change (at least 5 characters).");
  }
  validateInput(input);
  if (pendingFor(employee.id)) {
    throw new SalaryError(409, "REVISION_PENDING", "This employee already has a salary change waiting for review.");
  }

  const after = buildCompensation(input);
  if (fingerprint(after) === fingerprint(employee.compensation)) {
    throw new SalaryError(400, "NO_CHANGE", "These amounts match the current salary structure.");
  }

  const revision: SalaryRevision = {
    id: `sal-${String(revisionSeq++).padStart(4, "0")}`,
    companyId: user.companyId,
    employeeId: employee.id,
    employeeCode: employee.employeeCode,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    status: "pending",
    effectiveMonth: input.effectiveMonth,
    reason: reason.slice(0, 300),
    before: structuredClone(employee.compensation),
    after,
    proposedAt: now(),
    proposedById: user.id,
    proposedByName: user.name,
  };
  revisions.push(revision);
  return revision;
}

export function reviewRevision(
  user: AuthUser,
  revisionId: string,
  decision: "approve" | "reject",
  note: string,
) {
  const revision = revisions.find((row) => row.id === revisionId && row.companyId === user.companyId);
  if (!revision) throw new SalaryError(404, "NOT_FOUND", "Salary change not found.");
  if (revision.status !== "pending") {
    throw new SalaryError(409, "INVALID_STATE", "This salary change has already been reviewed.");
  }
  assertNotOwnSalary(user, revision.employeeId, "approve or reject a change to");
  if (revision.proposedById === user.id) {
    throw new SalaryError(
      403,
      "SEPARATION_OF_DUTIES",
      "A different approver must review this change. The person who proposed it cannot approve it.",
    );
  }
  const cleanNote = note.trim().slice(0, 300);
  if (decision === "reject" && !cleanNote) {
    throw new SalaryError(400, "VALIDATION_ERROR", "Add a note explaining why the change was rejected.");
  }

  revision.reviewedAt = now();
  revision.reviewedById = user.id;
  revision.reviewedByName = user.name;
  revision.reviewNote = cleanNote || undefined;

  if (decision === "reject") {
    revision.status = "rejected";
    return revision;
  }

  const employee = requireEmployee(user.companyId, revision.employeeId);
  if (!baseByEmployee[employee.id]) baseByEmployee[employee.id] = structuredClone(employee.compensation);
  revision.status = "approved";

  // The employee record always shows the most recent structure.
  const latest = revisions
    .filter((row) => row.employeeId === employee.id && row.status === "approved")
    .sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth) || (a.reviewedAt ?? "").localeCompare(b.reviewedAt ?? ""))
    .at(-1);
  employee.compensation = structuredClone(latest?.after ?? revision.after);

  // Approving a change also verifies the resulting structure.
  verifications[employee.id] = {
    fingerprint: fingerprint(employee.compensation),
    at: now(),
    byId: user.id,
    byName: user.name,
  };
  return revision;
}

export function verifyEmployee(user: AuthUser, employeeId: string) {
  assertNotOwnSalary(user, employeeId, "verify");
  const employee = requireEmployee(user.companyId, employeeId);
  const pending = pendingFor(employee.id);
  if (pending) {
    throw new SalaryError(409, "REVISION_PENDING", "Review the pending salary change before verifying this employee.");
  }
  verifications[employee.id] = {
    fingerprint: fingerprint(employee.compensation),
    at: now(),
    byId: user.id,
    byName: user.name,
  };
}

export function verifyAll(user: AuthUser) {
  let verified = 0;
  for (const employee of companyEmployees(user.companyId)) {
    if (employee.id === user.employeeId) continue; // never verify your own pay
    if (pendingFor(employee.id)) continue;
    if (verificationFor(employee.id).state === "verified") continue;
    verifications[employee.id] = {
      fingerprint: fingerprint(employee.compensation),
      at: now(),
      byId: user.id,
      byName: user.name,
    };
    verified += 1;
  }
  return verified;
}
