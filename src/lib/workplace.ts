import { asOfDate, asOfMonth } from "@/lib/clock";
import { findCompany } from "@/lib/companies";
import {
  addEmployee,
  applyMonthlyPay,
  balancesFor,
  employees,
  findEmployee,
  leaveBalancesByEmployee,
} from "@/lib/data";
import { can, isHrStaff, roleIdsOf, scopeGranting } from "@/lib/permissions/engine";
import { canAccessEmployee, tenantEmployees, viewerCompanyId } from "@/lib/tenant";
import { ensureEmployeeLogin, listManagedUsers } from "@/lib/users";
import type { AuthUser, Employee } from "@/lib/types";

export type AttendancePolicy = {
  companyId: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  requireSelfie: boolean;
  requireGeofence: boolean;
};

export type Shift = {
  id: string;
  companyId: string;
  name: string;
  start: string;
  end: string;
};

export type ShiftAssignment = {
  companyId: string;
  employeeId: string;
  shiftId: string;
};

export type ClockEvidence = {
  employeeId: string;
  date: string;
  action: "clock_in" | "clock_out";
  latitude: number | null;
  longitude: number | null;
  distanceMeters: number | null;
  insideFence: boolean;
  selfie: string | null;
  at: string;
};

export type OvertimeRow = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  date: string;
  hours: number;
  status: "pending" | "approved" | "rejected";
};

export type LeavePolicy = {
  companyId: string;
  group: "office" | "field";
  casual: number;
  sick: number;
  earned: number;
  maternity: number;
  paternity: number;
  compOff: number;
  encashMax: number;
  accrual: "annual" | "monthly";
  accruedThrough: string;
};

export type ShiftRotation = {
  id: string;
  companyId: string;
  name: string;
  shiftIds: string[];
};

export type Encashment = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  days: number;
  amount: number;
  month: string;
  status: "pending" | "approved" | "rejected";
};

export type HrLetter = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  kind: "experience" | "relieving" | "offer";
  body: string;
  signedName: string;
  status: "issued" | "signed";
};

export type Calibration = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  performance: number;
  potential: number;
  box: string;
};

export type PipCase = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  goal: string;
  status: "open" | "closed";
};

export type FieldPing = {
  employeeId: string;
  companyId: string;
  latitude: number;
  longitude: number;
  at: string;
};

export type Form24Q = {
  id: string;
  companyId: string;
  quarter: string;
  amount: number;
  status: "ready" | "filed";
  csv: string;
};

export type TaxDeclaration = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  financialYear: string;
  section80c: number;
  section80d: number;
  hraRent: number;
  proofNote: string;
  status: "draft" | "submitted" | "verified";
};

export type Loan = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  principal: number;
  emi: number;
  remaining: number;
  status: "pending" | "active" | "closed" | "rejected";
  reason: string;
};

export type ExitCase = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  lastDay: string;
  reason: string;
  status: "requested" | "cleared" | "settled";
  settlement: number | null;
  clearances: { hr: boolean; it: boolean; finance: boolean };
};

export type LoanRecovery = {
  loanId: string;
  companyId: string;
  employeeId: string;
  month: string;
  amount: number;
};

export type Offer = {
  id: string;
  companyId: string;
  candidateId: string;
  candidateName: string;
  email: string;
  jobTitle: string;
  annualCtc: number;
  joinDate: string;
  status: "issued" | "accepted" | "declined";
};

export type ReviewCycle = {
  id: string;
  companyId: string;
  name: string;
  status: "open" | "closed";
};

export type Review = {
  id: string;
  companyId: string;
  cycleId: string;
  employeeId: string;
  employeeName: string;
  reviewerId: string;
  reviewerName: string;
  relation: "self" | "manager" | "peer";
  score: number | null;
  comment: string;
  status: "pending" | "submitted";
};

export type Project = {
  id: string;
  companyId: string;
  name: string;
  billable: boolean;
  rate: number;
};

export type TimeEntry = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  projectId: string;
  projectName: string;
  date: string;
  hours: number;
  note: string;
  status: "pending" | "approved" | "rejected";
};

export type StatutoryReturn = {
  id: string;
  companyId: string;
  month: string;
  kind: "PF" | "ESI" | "PT" | "TDS";
  amount: number;
  employees: number;
  status: "ready" | "filed";
  csv: string;
};

type Store = {
  seq: number;
  policies: AttendancePolicy[];
  shifts: Shift[];
  assignments: ShiftAssignment[];
  evidence: ClockEvidence[];
  overtime: OvertimeRow[];
  leavePolicies: LeavePolicy[];
  tax: TaxDeclaration[];
  loans: Loan[];
  recoveries: LoanRecovery[];
  exits: ExitCase[];
  offers: Offer[];
  cycles: ReviewCycle[];
  reviews: Review[];
  projects: Project[];
  entries: TimeEntry[];
  returns: StatutoryReturn[];
  rotations: ShiftRotation[];
  rotationAssign: { companyId: string; employeeId: string; rotationId: string }[];
  encashments: Encashment[];
  letters: HrLetter[];
  calibrations: Calibration[];
  pips: PipCase[];
  fieldPings: FieldPing[];
  form24q: Form24Q[];
  devicePunches: { employeeId: string; companyId: string; action: string; deviceId: string; at: string }[];
};

const CITY: Record<string, { latitude: number; longitude: number }> = {
  Indore: { latitude: 22.7196, longitude: 75.8577 },
  Pune: { latitude: 18.5204, longitude: 73.8567 },
  Bengaluru: { latitude: 12.9716, longitude: 77.5946 },
};

let store = emptyStore();

function emptyStore(): Store {
  return {
    seq: 1,
    policies: [],
    shifts: [],
    assignments: [],
    evidence: [],
    overtime: [],
    leavePolicies: [],
    tax: [],
    loans: [],
    recoveries: [],
    exits: [],
    offers: [],
    cycles: [],
    reviews: [],
    projects: [],
    entries: [],
    returns: [],
    rotations: [],
    rotationAssign: [],
    encashments: [],
    letters: [],
    calibrations: [],
    pips: [],
    fieldPings: [],
    form24q: [],
    devicePunches: [],
  };
}

function nextId(prefix: string) {
  const id = `${prefix}-${store.seq}`;
  store.seq += 1;
  return id;
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function money(value: unknown) {
  const amount = Math.round(Number(value));
  if (!Number.isFinite(amount)) throw new Error("Enter a whole rupee amount.");
  return amount;
}

function nameOf(employee: Employee) {
  return employee.displayName || `${employee.firstName} ${employee.lastName}`.trim();
}

function companyIds() {
  return [...new Set(employees.map((employee) => employee.companyId).filter(Boolean))];
}

export function ensureWorkplaceSeed() {
  for (const companyId of companyIds()) {
    const company = findCompany(companyId);
    const city = CITY[company?.location ?? ""] ?? CITY.Indore;
    if (!store.policies.some((row) => row.companyId === companyId)) {
      store.policies.push({
        companyId,
        latitude: city.latitude,
        longitude: city.longitude,
        radiusMeters: 400,
        requireSelfie: true,
        requireGeofence: true,
      });
    }
    if (!store.shifts.some((row) => row.companyId === companyId)) {
      store.shifts.push(
        { id: nextId("shift"), companyId, name: "General", start: "09:30", end: "18:30" },
        { id: nextId("shift"), companyId, name: "Night", start: "21:00", end: "06:00" },
      );
    }
    for (const policy of store.leavePolicies.filter((row) => row.companyId === companyId)) {
      policy.group = policy.group === "field" ? "field" : "office";
      policy.maternity = policy.maternity ?? 0;
      policy.paternity = policy.paternity ?? 0;
      policy.compOff = policy.compOff ?? 0;
      policy.encashMax = policy.encashMax ?? 5;
    }
    if (!store.leavePolicies.some((row) => row.companyId === companyId && row.group === "office")) {
      store.leavePolicies.push({
        companyId,
        group: "office",
        casual: 12,
        sick: 10,
        earned: 18,
        maternity: 182,
        paternity: 15,
        compOff: 0,
        encashMax: 5,
        accrual: "annual",
        accruedThrough: asOfMonth(),
      });
    }
    if (!store.leavePolicies.some((row) => row.companyId === companyId && row.group === "field")) {
      store.leavePolicies.push({
        companyId,
        group: "field",
        casual: 8,
        sick: 8,
        earned: 15,
        maternity: 182,
        paternity: 15,
        compOff: 2,
        encashMax: 3,
        accrual: "annual",
        accruedThrough: asOfMonth(),
      });
    }
    applyLeaveAccrual(companyId);
    for (const person of employees.filter((row) => row.companyId === companyId && row.status !== "exited")) {
      const policy = leavePolicyFor(person);
      if (!policy) continue;
      const rows = balancesFor(person.id);
      const ensure = (type: string, entitled: number) => {
        if (!rows.some((item) => item.type === type)) rows.push({ type, entitled, used: 0, remaining: entitled });
      };
      ensure("Maternity leave", policy.maternity);
      ensure("Paternity leave", policy.paternity);
      ensure("Comp off", policy.compOff);
    }
    if (!store.projects.some((row) => row.companyId === companyId)) {
      store.projects.push({ id: nextId("proj"), companyId, name: "Internal delivery", billable: false, rate: 0 });
    }
    for (const project of store.projects.filter((row) => row.companyId === companyId)) {
      project.rate = project.rate ?? 0;
    }
  }
}

function policyFor(companyId: string) {
  ensureWorkplaceSeed();
  return store.policies.find((row) => row.companyId === companyId)!;
}

export function attendancePolicyFor(companyId: string) {
  return policyFor(companyId);
}

export function latestClockEvidence(employeeId: string) {
  return store.evidence
    .filter((row) => row.employeeId === employeeId)
    .slice(0, 4)
    .map((row) => ({
      action: row.action,
      date: row.date,
      distanceMeters: row.distanceMeters,
      insideFence: row.insideFence,
      selfie: row.selfie ? "saved" : null,
      at: row.at,
    }));
}

function fyMonthIndex(month: string) {
  const value = Number(month.slice(5, 7));
  return value >= 4 ? value - 3 : value + 9;
}

function monthlyCredit(annual: number, monthIndex: number) {
  const base = Math.floor(annual / 12);
  const extra = annual - base * 12;
  return base + (monthIndex <= extra ? 1 : 0);
}

function leaveGroupOf(employee: Employee) {
  return employee.workMode === "Remote" ? "field" : "office";
}

function leavePolicyFor(employee: Employee) {
  return (
    store.leavePolicies.find((row) => row.companyId === employee.companyId && row.group === leaveGroupOf(employee)) ??
    store.leavePolicies.find((row) => row.companyId === employee.companyId) ??
    null
  );
}

function setBalance(personId: string, type: string, entitled: number) {
  const rows = balancesFor(personId);
  const row = rows.find((item) => item.type === type);
  if (!row) rows.push({ type, entitled, used: 0, remaining: entitled });
  else {
    row.entitled = entitled;
    row.remaining = Math.max(0, entitled - row.used);
  }
  leaveBalancesByEmployee[personId] = rows;
}

function writePolicyBalances(person: Employee, policy: LeavePolicy, casual: number, sick: number, earned: number) {
  setBalance(person.id, "Casual leave", casual);
  setBalance(person.id, "Sick leave", sick);
  setBalance(person.id, "Earned leave", earned);
  setBalance(person.id, "Maternity leave", policy.maternity);
  setBalance(person.id, "Paternity leave", policy.paternity);
  setBalance(person.id, "Comp off", policy.compOff);
}

function applyLeaveAccrual(companyId: string) {
  const month = asOfMonth();
  const index = fyMonthIndex(month);
  for (const policy of store.leavePolicies.filter((row) => row.companyId === companyId)) {
    if (policy.accrual !== "monthly") continue;
    if (!policy.accruedThrough) policy.accruedThrough = month;
    if (policy.accruedThrough >= month) continue;
    for (const person of employees.filter((row) => row.companyId === companyId && row.status !== "exited" && leaveGroupOf(row) === policy.group)) {
      const rows = balancesFor(person.id);
      const add = (type: string, annual: number) => {
        let row = rows.find((item) => item.type === type);
        if (!row) {
          row = { type, entitled: 0, used: 0, remaining: 0 };
          rows.push(row);
        }
        const credit = monthlyCredit(annual, index);
        row.entitled += credit;
        row.remaining += credit;
      };
      add("Casual leave", policy.casual);
      add("Sick leave", policy.sick);
      add("Earned leave", policy.earned);
      leaveBalancesByEmployee[person.id] = rows;
    }
    policy.accruedThrough = month;
  }
}

function metersBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function shiftFor(employeeId: string) {
  ensureWorkplaceSeed();
  const employee = findEmployee(employeeId);
  const companyId = employee?.companyId ?? "";
  const rotationLink = store.rotationAssign.find((row) => row.employeeId === employeeId);
  const rotation = store.rotations.find((row) => row.id === rotationLink?.rotationId);
  const week = Math.floor(Date.parse(`${asOfDate()}T00:00:00Z`) / 604800000);
  const rotatedId = rotation?.shiftIds.length ? rotation.shiftIds[week % rotation.shiftIds.length] : "";
  const assigned = store.assignments.find((row) => row.employeeId === employeeId);
  const shift =
    store.shifts.find((row) => row.id === rotatedId) ??
    store.shifts.find((row) => row.id === assigned?.shiftId) ??
    store.shifts.find((row) => row.companyId === companyId && row.name === "General");
  return shift ?? { id: "general", companyId, name: "General", start: "09:30", end: "18:30" };
}

function shiftMinutes(shift: Shift) {
  const start = Number(shift.start.slice(0, 2)) * 60 + Number(shift.start.slice(3, 5));
  let end = Number(shift.end.slice(0, 2)) * 60 + Number(shift.end.slice(3, 5));
  if (end <= start) end += 24 * 60;
  return end - start;
}

/** Called before a punch is saved. Throws when the company policy is not met. */
export function assertClockEvidence(
  employeeId: string,
  action: "clock_in" | "clock_out",
  input: { latitude?: number; longitude?: number; selfie?: string; mode?: string },
) {
  const employee = findEmployee(employeeId);
  if (!employee) throw new Error("Employee not found.");
  const policy = policyFor(employee.companyId);
  const remote = input.mode === "wfh" || input.mode === "onduty";
  let distance: number | null = null;
  let inside = true;
  if (policy.requireGeofence && !remote) {
    if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) {
      throw new Error("Allow location so the office geofence can be checked.");
    }
    distance = metersBetween(policy.latitude, policy.longitude, input.latitude!, input.longitude!);
    inside = distance <= policy.radiusMeters;
    if (!inside) {
      throw new Error(`You are ${distance} m from the office. Clock in inside ${policy.radiusMeters} m, or mark work from home.`);
    }
  }
  const selfie = input.selfie?.trim() || null;
  if (policy.requireSelfie && !selfie) throw new Error("Take a selfie before you clock in or out.");
  if (selfie && (!selfie.startsWith("data:image/") || selfie.length > 180_000)) {
    throw new Error("The selfie could not be saved. Take the photo again.");
  }
  store.evidence.unshift({
    employeeId,
    date: asOfDate(),
    action,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    distanceMeters: distance,
    insideFence: inside,
    selfie,
    at: new Date().toISOString(),
  });
}

export function recordOvertime(employeeId: string, checkIn: string, checkOut: string) {
  const employee = findEmployee(employeeId);
  if (!employee) return;
  const shift = shiftFor(employeeId);
  const start = Number(checkIn.slice(0, 2)) * 60 + Number(checkIn.slice(3, 5));
  let end = Number(checkOut.slice(0, 2)) * 60 + Number(checkOut.slice(3, 5));
  if (end < start) end += 24 * 60;
  const extra = Math.round(((end - start - shiftMinutes(shift)) / 60) * 10) / 10;
  if (extra < 0.5) return;
  const existing = store.overtime.find((row) => row.employeeId === employeeId && row.date === asOfDate());
  if (existing) {
    existing.hours = extra;
    existing.status = "pending";
    return;
  }
  store.overtime.unshift({
    id: nextId("ot"),
    companyId: employee.companyId,
    employeeId,
    employeeName: nameOf(employee),
    date: asOfDate(),
    hours: extra,
    status: "pending",
  });
}

function estimatedMonthlyTds(employee: Employee, declaration: TaxDeclaration) {
  const annual = employee.compensation.monthlyGross * 12;
  const hraRelief = Math.min(declaration.hraRent, employee.compensation.hra * 12, Math.round(annual * 0.4));
  const taxable = Math.max(
    0,
    annual - 75000 - Math.min(declaration.section80c, 150000) - Math.min(declaration.section80d, 25000) - hraRelief,
  );
  let tax = 0;
  if (taxable > 1000000) tax = 112500 + (taxable - 1000000) * 0.3;
  else if (taxable > 500000) tax = 12500 + (taxable - 500000) * 0.2;
  else if (taxable > 250000) tax = (taxable - 250000) * 0.05;
  return Math.round(tax / 12);
}

export function payrollAdjustments(employeeId: string, month: string) {
  ensureWorkplaceSeed();
  const overtimePay = store.overtime
    .filter((row) => row.employeeId === employeeId && row.date.startsWith(month) && row.status === "approved")
    .reduce((sum, row) => {
      const employee = findEmployee(employeeId);
      const hourly = employee ? Math.round(employee.compensation.monthlyGross / 30 / 8) : 0;
      return sum + Math.round(row.hours * hourly * 1.5);
    }, 0);
  const recovered = store.recoveries
    .filter((row) => row.employeeId === employeeId && row.month === month)
    .reduce((sum, row) => sum + row.amount, 0);
  const openEmi =
    month === asOfMonth() && recovered === 0
      ? store.loans
          .filter((row) => row.employeeId === employeeId && row.status === "active")
          .reduce((sum, row) => sum + Math.min(row.emi, row.remaining), 0)
      : 0;
  const employee = findEmployee(employeeId);
  const declaration = store.tax.find(
    (row) => row.employeeId === employeeId && row.financialYear === financialYear() && row.status === "verified",
  );
  const monthlyTds = employee && declaration ? estimatedMonthlyTds(employee, declaration) : null;
  const encashmentPay = store.encashments
    .filter((row) => row.employeeId === employeeId && row.month === month && row.status === "approved")
    .reduce((sum, row) => sum + row.amount, 0);
  return { overtimePay, loanEmi: recovered || openEmi, monthlyTds, encashmentPay };
}

export function recoverLoansForMonth(companyId: string, month: string) {
  ensureWorkplaceSeed();
  for (const loan of store.loans.filter((row) => row.companyId === companyId && row.status === "active")) {
    if (store.recoveries.some((row) => row.loanId === loan.id && row.month === month)) continue;
    const amount = Math.min(loan.emi, loan.remaining);
    if (amount <= 0) continue;
    loan.remaining -= amount;
    if (loan.remaining <= 0) {
      loan.remaining = 0;
      loan.status = "closed";
    }
    store.recoveries.push({
      loanId: loan.id,
      companyId,
      employeeId: loan.employeeId,
      month,
      amount,
    });
  }
}

function canManagePeople(user: AuthUser) {
  return isHrStaff(roleIdsOf(user));
}

function companyScope(roles: ReturnType<typeof roleIdsOf>, moduleId: "compliance" | "payroll" | "recruitment" | "attendance" | "leave", action: "view" | "edit" | "configure") {
  const scope = scopeGranting(roles, moduleId, action);
  return scope === "organization" || scope === "entity";
}

function capsFor(user: AuthUser) {
  const roles = roleIdsOf(user);
  const hr = isHrStaff(roles);
  return {
    attendancePolicy: hr || roles.includes("attendance_admin") || companyScope(roles, "attendance", "configure"),
    shifts: hr || roles.includes("attendance_admin") || companyScope(roles, "attendance", "edit"),
    leavePolicy: hr || roles.includes("leave_admin") || companyScope(roles, "leave", "configure"),
    verifyTax: hr || can(roles, "payroll", "edit"),
    loans: hr || can(roles, "payroll", "edit") || can(roles, "payroll", "approve"),
    clearHr: hr,
    clearIt: roles.includes("it_admin"),
    clearFinance: roles.includes("finance_manager") || can(roles, "payroll", "approve"),
    settleExit: hr || can(roles, "payroll", "edit"),
    offers: hr || roles.includes("recruiter") || roles.includes("recruitment_coordinator") || companyScope(roles, "recruitment", "edit"),
    reviews: hr || roles.includes("performance_manager"),
    projects: hr,
    returns: hr || can(roles, "compliance", "edit") || can(roles, "payroll", "edit"),
    viewReturns: hr || companyScope(roles, "compliance", "view") || companyScope(roles, "payroll", "view"),
    encash: hr || can(roles, "payroll", "edit"),
    device: hr || roles.includes("attendance_admin") || companyScope(roles, "attendance", "edit"),
    letters: hr,
    calibrate: hr || roles.includes("performance_manager"),
    rates: hr || can(roles, "payroll", "edit"),
  };
}

const PREFERRED_LOGINS: Record<string, Record<string, string>> = {
  "co-odt": {
    employee: "sourabh.kosti@orangedatatech.com",
    attendance_admin: "rajat.saxena@orangedatatech.com",
    leave_admin: "shikha.somani@orangedatatech.com",
    hr_head: "shikha.somani@orangedatatech.com",
    payroll_admin: "piyush.bijwey@orangedatatech.com",
    compliance_officer: "vishakha.maamur@orangedatatech.com",
    finance_manager: "taniya.rastogi@orangedatatech.com",
    it_admin: "aditya.upadhyay@orangedatatech.com",
    recruiter: "swapna.deshmukh@orangedatatech.com",
    performance_manager: "kritika.bansal@orangedatatech.com",
    reporting_manager: "jeet.kumar@orangedatatech.com",
  },
  "co-northpeak": {
    employee: "tanmay.chavan@northpeak.demo",
    attendance_admin: "shweta.desai@northpeak.demo",
    hr_head: "sneha.joshi@northpeak.demo",
    leave_admin: "sneha.joshi@northpeak.demo",
    hr_manager: "sneha.joshi@northpeak.demo",
    payroll_admin: "vikram.bhosale@northpeak.demo",
    compliance_officer: "meghna.deshpande@northpeak.demo",
    finance_manager: "sanjay.more@northpeak.demo",
    it_admin: "neha.kale@northpeak.demo",
    recruiter: "rohit.gaikwad@northpeak.demo",
    performance_manager: "ritu.salvi@northpeak.demo",
    reporting_manager: "pooja.shinde@northpeak.demo",
  },
  "co-brightwave": {
    employee: "sandeep.murthy@brightwave.demo",
    attendance_admin: "nisha.joseph@brightwave.demo",
    hr_head: "suresh.nair@brightwave.demo",
    leave_admin: "suresh.nair@brightwave.demo",
    payroll_admin: "arvind.kumar@brightwave.demo",
    compliance_officer: "preeti.kamath@brightwave.demo",
    finance_manager: "harish.gowda@brightwave.demo",
    it_admin: "kiran.rao@brightwave.demo",
    recruiter: "suresh.nair@brightwave.demo",
    performance_manager: "suresh.nair@brightwave.demo",
    reporting_manager: "naveen.shetty@brightwave.demo",
  },
};

function loginForRole(companyId: string, role: string) {
  const people = listManagedUsers().filter((account) => account.companyId === companyId);
  const hasRole = (account: (typeof people)[number]) => account.roles?.includes(role) || account.role === role;
  const preferred = PREFERRED_LOGINS[companyId]?.[role];
  const preferredAccount = preferred ? people.find((account) => account.email.toLowerCase() === preferred && hasRole(account)) : undefined;
  const dedicated = people.find((account) => hasRole(account) && account.roles?.every((item) => item === role || item === "employee"));
  return (preferredAccount ?? dedicated ?? people.find(hasRole))?.email ?? "";
}

function checkLogin(companyId: string, step: string, role: string, roleId: string, ...fallbackRoles: string[]) {
  const email = [roleId, ...fallbackRoles].map((id) => loginForRole(companyId, id)).find(Boolean) ?? "";
  return { step, role, email };
}

function canApproveTime(user: AuthUser, employeeId: string) {
  if (employeeId === user.employeeId) return false;
  if (!canAccessEmployee(user, employeeId)) return false;
  if (canManagePeople(user) || can(roleIdsOf(user), "attendance", "approve")) return true;
  return findEmployee(employeeId)?.managerId === user.employeeId;
}

export async function workplacePayload(user: AuthUser) {
  ensureWorkplaceSeed();
  const { offerCandidates } = await import("@/lib/modules");
  const companyId = viewerCompanyId(user);
  const employee = findEmployee(user.employeeId);
  const manage = canManagePeople(user);
  const caps = capsFor(user);
  const seeStaff = manage || caps.verifyTax || caps.loans || caps.clearIt || caps.clearFinance || caps.settleExit;
  const mine = <T extends { employeeId: string }>(rows: T[]) =>
    rows.filter((row) => row.employeeId === user.employeeId || (seeStaff && canAccessEmployee(user, row.employeeId)));
  const company = <T extends { companyId: string }>(rows: T[]) =>
    rows.filter((row) => row.companyId === companyId || roleIdsOf(user).includes("super_admin"));

  return {
    manage,
    caps,
    employeeId: user.employeeId,
    canOpenPip: caps.calibrate || tenantEmployees(user).some((person) => person.managerId === user.employeeId),
    checks: [
      {
        scenario: "Selfie and geofence",
        role: "Employee, then Attendance Admin",
        login: loginForRole(companyId, "employee"),
        steps: "Clock in on Attendance with the camera and location. Then the Attendance Admin saves the office point on Workplace.",
        logins: [
          checkLogin(companyId, "Clock in with selfie and location", "Employee", "employee"),
          checkLogin(companyId, "Save the office point and radius", "Attendance Admin", "attendance_admin", "hr_head", "hr_manager"),
        ],
      },
      {
        scenario: "Shifts and overtime",
        role: "Attendance Admin, then Reporting Manager",
        login: loginForRole(companyId, "attendance_admin") || loginForRole(companyId, "hr_head"),
        steps: "Add a shift and assign it. After clock-out past the shift, the manager approves overtime.",
        logins: [
          checkLogin(companyId, "Add a shift and assign it", "Attendance Admin", "attendance_admin", "hr_head", "hr_manager"),
          checkLogin(companyId, "Approve the overtime", "Reporting Manager", "reporting_manager"),
        ],
      },
      {
        scenario: "Leave policy",
        role: "Leave Admin",
        login: loginForRole(companyId, "leave_admin") || loginForRole(companyId, "hr_head") || loginForRole(companyId, "hr_manager"),
        steps: "Set casual, sick, and earned days, choose annual or monthly, and save. Open Leave and confirm the balances.",
        logins: [checkLogin(companyId, "Save the leave policy", "Leave Admin", "leave_admin", "hr_head", "hr_manager")],
      },
      {
        scenario: "Statutory returns",
        role: "Payroll Admin or Compliance Officer",
        login: loginForRole(companyId, "payroll_admin") || loginForRole(companyId, "compliance_officer"),
        steps: "Generate this month, download the CSV, and mark the return filed.",
        logins: [
          checkLogin(companyId, "Generate, download, and file the return", "Payroll Admin", "payroll_admin"),
          checkLogin(companyId, "Or file the same return", "Compliance Officer", "compliance_officer"),
        ],
      },
      {
        scenario: "Tax and Form 16",
        role: "Employee, then Payroll Admin",
        login: loginForRole(companyId, "employee"),
        steps: "Submit 80C, 80D, and rent. Payroll Admin verifies it. Download Form 16 and open the payslip.",
        logins: [
          checkLogin(companyId, "Submit the tax declaration", "Employee", "employee"),
          checkLogin(companyId, "Verify the declaration", "Payroll Admin", "payroll_admin"),
        ],
      },
      {
        scenario: "Loans",
        role: "Employee, then Finance Manager",
        login: loginForRole(companyId, "finance_manager"),
        steps: "The employee requests a loan. Finance Manager approves it. The payslip shows the EMI.",
        logins: [
          checkLogin(companyId, "Request the loan", "Employee", "employee"),
          checkLogin(companyId, "Approve the loan", "Finance Manager", "finance_manager"),
        ],
      },
      {
        scenario: "Exit and full and final",
        role: "Employee, HR, IT Admin, Finance Manager",
        login: loginForRole(companyId, "hr_head"),
        steps: "The employee requests exit. Each clearer signs their part, then HR settles.",
        logins: [
          checkLogin(companyId, "Request exit", "Employee", "employee"),
          checkLogin(companyId, "Clear HR", "HR Head", "hr_head", "hr_manager"),
          checkLogin(companyId, "Clear IT", "IT Admin", "it_admin"),
          checkLogin(companyId, "Clear finance", "Finance Manager", "finance_manager"),
          checkLogin(companyId, "Settle full and final", "HR Head", "hr_head", "hr_manager"),
        ],
      },
      {
        scenario: "Hiring through offer",
        role: "Recruiter",
        login: loginForRole(companyId, "recruiter"),
        steps: "Publish the job, parse a resume, save a scorecard, issue the offer, then accept and join. The career page is /careers. Sign in with the new email and password password.",
        logins: [checkLogin(companyId, "Publish, score, issue the offer, then accept and join", "Recruiter", "recruiter", "hr_head", "hr_manager")],
      },
      {
        scenario: "360 reviews",
        role: "Performance Manager, then Employee",
        login: loginForRole(companyId, "performance_manager") || loginForRole(companyId, "hr_head"),
        steps: "Open a review cycle. Each person submits the pending self, manager, or peer score.",
        logins: [
          checkLogin(companyId, "Open the review cycle", "Performance Manager", "performance_manager", "hr_head", "hr_manager"),
          checkLogin(companyId, "Submit the pending score", "Employee", "employee"),
        ],
      },
      {
        scenario: "Timesheets",
        role: "Employee, then Reporting Manager",
        login: loginForRole(companyId, "reporting_manager"),
        steps: "The employee logs hours. The manager approves the entry.",
        logins: [
          checkLogin(companyId, "Log hours on a project", "Employee", "employee"),
          checkLogin(companyId, "Approve the time entry", "Reporting Manager", "reporting_manager"),
        ],
      },
      {
        scenario: "Leave groups and encashment",
        role: "Leave Admin, then Employee, then Payroll Admin",
        login: loginForRole(companyId, "leave_admin") || loginForRole(companyId, "hr_head"),
        steps: "Save the office or field policy, including maternity, paternity, and comp off. The employee requests earned-leave encashment. Payroll Admin approves it.",
        logins: [
          checkLogin(companyId, "Save the office or field leave policy", "Leave Admin", "leave_admin", "hr_head", "hr_manager"),
          checkLogin(companyId, "Request encashment", "Employee", "employee"),
          checkLogin(companyId, "Approve encashment", "Payroll Admin", "payroll_admin"),
        ],
      },
      {
        scenario: "Device punch and shift rotation",
        role: "Attendance Admin, then Employee",
        login: loginForRole(companyId, "attendance_admin") || loginForRole(companyId, "hr_head"),
        steps: "Record a biometric device punch. Save a weekly rotation and assign it. The employee shares a field location.",
        logins: [
          checkLogin(companyId, "Record the device punch and assign the rotation", "Attendance Admin", "attendance_admin", "hr_head", "hr_manager"),
          checkLogin(companyId, "Share field location", "Employee", "employee"),
        ],
      },
      {
        scenario: "Form 24Q and letters",
        role: "Payroll Admin, HR Head, Employee",
        login: loginForRole(companyId, "payroll_admin"),
        steps: "Generate Form 24Q and mark it filed. HR issues an experience letter. The employee signs it.",
        logins: [
          checkLogin(companyId, "Generate and file Form 24Q", "Payroll Admin", "payroll_admin"),
          checkLogin(companyId, "Issue the experience letter", "HR Head", "hr_head", "hr_manager"),
          checkLogin(companyId, "Sign the letter", "Employee", "employee"),
        ],
      },
      {
        scenario: "Calibration, 9-box, and PIP",
        role: "Performance Manager, then Reporting Manager",
        login: loginForRole(companyId, "performance_manager") || loginForRole(companyId, "hr_head"),
        steps: "Place the person on the 9-box. The manager opens a PIP with a goal and closes it when the goal is met.",
        logins: [
          checkLogin(companyId, "Save the 9-box calibration", "Performance Manager", "performance_manager", "hr_head", "hr_manager"),
          checkLogin(companyId, "Open the PIP", "Reporting Manager", "reporting_manager"),
        ],
      },
      {
        scenario: "Ask HR",
        role: "Any signed-in employee",
        login: loginForRole(companyId, "employee"),
        steps: "Ask about leave, attendance, loan, tax, or exit. The answer comes from that person's live records.",
        logins: [checkLogin(companyId, "Ask a question on Workplace", "Employee", "employee")],
      },
    ],
    policy: policyFor(companyId),
    shifts: company(store.shifts),
    assignment: store.assignments.find((row) => row.employeeId === user.employeeId) ?? null,
    shift: shiftFor(user.employeeId),
    overtime: company(store.overtime)
      .filter((row) => canApproveTime(user, row.employeeId) || row.employeeId === user.employeeId || manage)
      .map((row) => ({ ...row, canDecide: canApproveTime(user, row.employeeId) })),
    leavePolicy: (employee ? leavePolicyFor(employee) : null) ?? store.leavePolicies.find((row) => row.companyId === companyId && row.group === "office") ?? null,
    leavePolicies: caps.leavePolicy ? store.leavePolicies.filter((row) => row.companyId === companyId) : [],
    rotations: company(store.rotations),
    rotation: store.rotationAssign.find((row) => row.employeeId === user.employeeId) ?? null,
    encashments: mine(company(store.encashments)),
    letters: company(store.letters).filter((row) => caps.letters || caps.offers || row.employeeId === user.employeeId),
    calibrations: caps.calibrate ? company(store.calibrations) : company(store.calibrations).filter((row) => row.employeeId === user.employeeId),
    pips: company(store.pips).filter((row) => caps.calibrate || row.employeeId === user.employeeId || findEmployee(row.employeeId)?.managerId === user.employeeId),
    fieldPings: store.fieldPings.filter((row) => row.companyId === companyId && (row.employeeId === user.employeeId || canApproveTime(user, row.employeeId) || caps.device)).slice(0, 12),
    form24q: caps.viewReturns ? company(store.form24q) : [],
    devicePunches: caps.device ? company(store.devicePunches).slice(0, 8) : [],
    utilisation: company(store.entries)
      .filter((row) => row.status === "approved")
      .filter((row) => row.employeeId === user.employeeId || canApproveTime(user, row.employeeId) || manage || caps.rates)
      .reduce<Record<string, { hours: number; billed: number }>>((acc, row) => {
        const project = store.projects.find((item) => item.id === row.projectId);
        const current = acc[row.projectName] ?? { hours: 0, billed: 0 };
        current.hours += row.hours;
        current.billed += row.hours * (project?.rate ?? 0);
        acc[row.projectName] = current;
        return acc;
      }, {}),
    tax: mine(company(store.tax)),
    loans: mine(company(store.loans)),
    exits: company(store.exits)
      .filter((row) => seeStaff || row.employeeId === user.employeeId || canApproveTime(user, row.employeeId))
      .map((row) => ({
        ...row,
        clearances: row.clearances ?? { hr: false, it: false, finance: false },
      })),
    offers: manage || can(roleIdsOf(user), "recruitment", "view") ? company(store.offers) : [],
    candidates: manage || can(roleIdsOf(user), "recruitment", "view") ? offerCandidates(companyId) : [],
    canIssueOffer: caps.offers,
    cycles: company(store.cycles),
    reviews: company(store.reviews).filter(
      (row) => row.reviewerId === user.employeeId || row.employeeId === user.employeeId || manage,
    ),
    projects: company(store.projects),
    entries: company(store.entries)
      .filter((row) => row.employeeId === user.employeeId || canApproveTime(user, row.employeeId) || manage)
      .map((row) => ({ ...row, canDecide: canApproveTime(user, row.employeeId) })),
    returns: caps.viewReturns ? company(store.returns) : [],
    evidence: store.evidence
      .filter((row) => row.employeeId === user.employeeId)
      .slice(0, 4)
      .map((row) => ({ ...row, selfie: row.selfie ? "saved" : null })),
    people: tenantEmployees(user).map((employee) => ({
      id: employee.id,
      name: nameOf(employee),
      department: employee.department,
    })),
  };
}

export async function runWorkplaceAction(user: AuthUser, body: Record<string, unknown>) {
  ensureWorkplaceSeed();
  const { findOfferCandidate, markCandidateStage, openJoinerOnboarding } = await import("@/lib/modules");
  const action = text(body.action);
  const companyId = viewerCompanyId(user);
  const employee = findEmployee(user.employeeId);

  if (action === "save_policy") {
    if (!capsFor(user).attendancePolicy) throw new Error("Only HR or the Attendance Admin can change attendance policy.");
    const policy = policyFor(companyId);
    policy.latitude = Number(body.latitude);
    policy.longitude = Number(body.longitude);
    policy.radiusMeters = Math.max(50, Math.round(Number(body.radiusMeters) || 400));
    policy.requireSelfie = body.requireSelfie !== false;
    policy.requireGeofence = body.requireGeofence !== false;
    if (!Number.isFinite(policy.latitude) || !Number.isFinite(policy.longitude)) {
      throw new Error("Enter the office latitude and longitude.");
    }
    return "Attendance policy saved.";
  }

  if (action === "add_shift") {
    if (!capsFor(user).shifts) throw new Error("Only HR or the Attendance Admin can add a shift.");
    const name = text(body.name);
    const start = text(body.start);
    const end = text(body.end);
    if (!name || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) {
      throw new Error("Enter a shift name and start and end times.");
    }
    store.shifts.push({ id: nextId("shift"), companyId, name, start, end });
    return "Shift added.";
  }

  if (action === "assign_shift") {
    if (!capsFor(user).shifts) throw new Error("Only HR or the Attendance Admin can assign a shift.");
    const target = findEmployee(text(body.employeeId));
    const shift = store.shifts.find((row) => row.id === text(body.shiftId) && row.companyId === companyId);
    if (!target || !canAccessEmployee(user, target.id) || !shift) throw new Error("Choose an employee and a shift.");
    store.assignments = store.assignments.filter((row) => row.employeeId !== target.id);
    store.assignments.push({ companyId, employeeId: target.id, shiftId: shift.id });
    target.shift = `${shift.name} · ${shift.start}–${shift.end} IST`;
    return `${nameOf(target)} is on the ${shift.name} shift.`;
  }

  if (action === "decide_overtime") {
    const row = store.overtime.find((item) => item.id === text(body.id));
    if (!row || !canApproveTime(user, row.employeeId)) throw new Error("Overtime record not found.");
    const decision = text(body.decision);
    if (decision !== "approved" && decision !== "rejected") throw new Error("Approve or reject the overtime.");
    row.status = decision;
    return decision === "approved" ? "Overtime approved. It will appear on the payslip." : "Overtime rejected.";
  }

  if (action === "save_leave_policy") {
    if (!capsFor(user).leavePolicy) throw new Error("Only HR or the Leave Admin can change leave policy.");
    const group = text(body.group) === "field" ? "field" : "office";
    const policy = store.leavePolicies.find((row) => row.companyId === companyId && row.group === group);
    if (!policy) throw new Error("Leave policy not found.");
    policy.casual = Math.max(0, Math.round(Number(body.casual)));
    policy.sick = Math.max(0, Math.round(Number(body.sick)));
    policy.earned = Math.max(0, Math.round(Number(body.earned)));
    policy.maternity = Math.max(0, Math.round(Number(body.maternity ?? policy.maternity)));
    policy.paternity = Math.max(0, Math.round(Number(body.paternity ?? policy.paternity)));
    policy.compOff = Math.max(0, Math.round(Number(body.compOff ?? policy.compOff)));
    policy.encashMax = Math.max(0, Math.round(Number(body.encashMax ?? policy.encashMax)));
    policy.accrual = text(body.accrual) === "monthly" ? "monthly" : "annual";
    policy.accruedThrough = asOfMonth();
    const index = fyMonthIndex(asOfMonth());
    for (const person of employees.filter((row) => row.companyId === companyId && leaveGroupOf(row) === group)) {
      if (policy.accrual === "monthly") {
        let casual = 0;
        let sick = 0;
        let earned = 0;
        for (let month = 1; month <= index; month += 1) {
          casual += monthlyCredit(policy.casual, month);
          sick += monthlyCredit(policy.sick, month);
          earned += monthlyCredit(policy.earned, month);
        }
        writePolicyBalances(person, policy, casual, sick, earned);
      } else {
        writePolicyBalances(person, policy, policy.casual, policy.sick, policy.earned);
      }
    }
    return `${group === "field" ? "Field" : "Office"} leave policy saved.`;
  }

  if (action === "save_tax") {
    if (!employee) throw new Error("Employee not found.");
    const year = text(body.financialYear) || financialYear();
    let row = store.tax.find((item) => item.employeeId === user.employeeId && item.financialYear === year);
    if (!row) {
      row = {
        id: nextId("tax"),
        companyId,
        employeeId: user.employeeId,
        employeeName: nameOf(employee),
        financialYear: year,
        section80c: 0,
        section80d: 0,
        hraRent: 0,
        proofNote: "",
        status: "draft",
      };
      store.tax.unshift(row);
    }
    if (row.status === "verified") throw new Error("A verified declaration cannot be changed.");
    row.section80c = Math.max(0, money(body.section80c || 0));
    row.section80d = Math.max(0, money(body.section80d || 0));
    row.hraRent = Math.max(0, money(body.hraRent || 0));
    row.proofNote = text(body.proofNote);
    row.status = text(body.submit) === "yes" ? "submitted" : "draft";
    return row.status === "submitted" ? "Tax declaration submitted." : "Tax declaration saved.";
  }

  if (action === "verify_tax") {
    if (!capsFor(user).verifyTax) throw new Error("Only HR or Payroll Admin can verify a declaration.");
    const row = store.tax.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row || row.status !== "submitted") throw new Error("Only a submitted declaration can be verified.");
    if ((row.section80c > 0 || row.section80d > 0 || row.hraRent > 0) && !row.proofNote) {
      throw new Error("Ask the employee to add a proof note before verifying.");
    }
    row.status = "verified";
    const person = findEmployee(row.employeeId);
    if (person) person.compensation.monthlyTds = estimatedMonthlyTds(person, row);
    return "Declaration verified. Payroll tax now uses this declaration.";
  }

  if (action === "request_loan") {
    if (!employee) throw new Error("Employee not found.");
    const principal = money(body.principal);
    const months = Math.max(1, Math.round(Number(body.months) || 6));
    if (principal < 1000) throw new Error("A loan must be at least 1,000.");
    if (store.loans.some((row) => row.employeeId === user.employeeId && (row.status === "pending" || row.status === "active"))) {
      throw new Error("You already have an open loan or advance.");
    }
    store.loans.unshift({
      id: nextId("loan"),
      companyId,
      employeeId: user.employeeId,
      employeeName: nameOf(employee),
      principal,
      emi: Math.ceil(principal / months),
      remaining: principal,
      status: "pending",
      reason: text(body.reason) || "Salary advance",
    });
    return "Loan request submitted.";
  }

  if (action === "decide_loan") {
    if (!capsFor(user).loans) throw new Error("Only HR, Payroll, or Finance can decide a loan.");
    const row = store.loans.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row || row.status !== "pending") throw new Error("Loan request not found.");
    if (row.employeeId === user.employeeId) throw new Error("Someone else must approve your own loan.");
    const decision = text(body.decision);
    if (decision !== "approved" && decision !== "rejected") throw new Error("Approve or reject the loan.");
    row.status = decision === "approved" ? "active" : "rejected";
    return row.status === "active" ? "Loan approved. The EMI will be deducted from payroll." : "Loan rejected.";
  }

  if (action === "request_exit") {
    if (!employee) throw new Error("Employee not found.");
    if (store.exits.some((row) => row.employeeId === user.employeeId && row.status !== "settled")) {
      throw new Error("An exit is already open.");
    }
    const lastDay = text(body.lastDay);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastDay)) throw new Error("Choose the last working day.");
    store.exits.unshift({
      id: nextId("exit"),
      companyId,
      employeeId: user.employeeId,
      employeeName: nameOf(employee),
      lastDay,
      reason: text(body.reason) || "Resignation",
      status: "requested",
      settlement: null,
      clearances: { hr: false, it: false, finance: false },
    });
    return "Exit request submitted.";
  }

  if (action === "clear_exit") {
    const caps = capsFor(user);
    const row = store.exits.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row || row.status !== "requested") throw new Error("Exit request not found.");
    const area = text(body.area);
    row.clearances = row.clearances ?? { hr: false, it: false, finance: false };
    if (area === "hr" || area === "it" || area === "finance") {
      const allowed = area === "hr" ? caps.clearHr : area === "it" ? caps.clearIt : caps.clearFinance;
      if (!allowed) throw new Error(`Your role cannot clear ${area}.`);
      row.clearances[area] = true;
    } else {
      throw new Error("Clear HR, IT, or finance with the matching role.");
    }
    if (row.clearances.hr && row.clearances.it && row.clearances.finance) {
      row.status = "cleared";
      return "All clearances are done. Full and final can now be settled.";
    }
    return "Clearance saved. HR, IT, and finance must all clear the exit.";
  }

  if (action === "settle_exit") {
    if (!capsFor(user).settleExit) throw new Error("Only HR or Payroll Admin can settle full and final.");
    const row = store.exits.find((item) => item.id === text(body.id) && item.companyId === companyId);
    const person = row ? findEmployee(row.employeeId) : null;
    if (!row || !person || row.status !== "cleared") throw new Error("Clear the exit before settlement.");
    const leavePay = balancesFor(person.id).reduce((sum, item) => {
      const daily = Math.round(person.compensation.monthlyGross / 30);
      return sum + item.remaining * daily;
    }, 0);
    const loanDue = store.loans
      .filter((item) => item.employeeId === person.id && item.status === "active")
      .reduce((sum, item) => sum + item.remaining, 0);
    row.settlement = Math.max(0, person.compensation.monthlyNet + leavePay - loanDue);
    row.status = "settled";
    person.status = "exited";
    for (const loan of store.loans) {
      if (loan.employeeId === person.id && loan.status === "active") {
        loan.remaining = 0;
        loan.status = "closed";
      }
    }
    return `Full and final settled at ${row.settlement}.`;
  }

  if (action === "issue_offer") {
    if (!capsFor(user).offers) {
      throw new Error("You cannot issue an offer.");
    }
    const annualCtc = money(body.annualCtc);
    const joinDate = text(body.joinDate);
    if (annualCtc < 100000) throw new Error("Enter the annual CTC on the offer.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joinDate)) throw new Error("Choose the joining date.");
    const candidate = text(body.candidateId) ? findOfferCandidate(text(body.candidateId), companyId) : null;
    if (text(body.candidateId) && !candidate) throw new Error("Choose a candidate who is in interview or offer.");
    const candidateName = candidate?.name || text(body.candidateName);
    const email = (candidate?.email || text(body.email)).toLowerCase();
    if (!candidateName) throw new Error("Enter the candidate name.");
    if (candidate) markCandidateStage(candidate.id, companyId, "offer");
    const jobTitle = candidate?.jobTitle || text(body.jobTitle) || "New hire";
    store.offers.unshift({
      id: nextId("offer"),
      companyId,
      candidateId: candidate?.id ?? "",
      candidateName,
      email,
      jobTitle,
      annualCtc,
      joinDate,
      status: "issued",
    });
    store.letters.unshift({
      id: nextId("letter"),
      companyId,
      employeeId: "",
      employeeName: candidateName,
      kind: "offer",
      body: `Offer letter\n${candidateName}\n${jobTitle}\nAnnual CTC ${annualCtc}\nJoin date ${joinDate}`,
      signedName: "",
      status: "issued",
    });
    return "Offer issued. The offer letter is ready on Workplace.";
  }

  if (action === "decline_offer") {
    if (!capsFor(user).offers) throw new Error("Only hiring roles can decline an offer.");
    const offer = store.offers.find((row) => row.id === text(body.id) && row.companyId === companyId);
    if (!offer || offer.status !== "issued") throw new Error("Offer not found.");
    offer.status = "declined";
    if (offer.candidateId) markCandidateStage(offer.candidateId, companyId, "rejected");
    return "Offer declined.";
  }

  if (action === "accept_offer") {
    if (!capsFor(user).offers) throw new Error("Only hiring roles can accept an offer.");
    const offer = store.offers.find((row) => row.id === text(body.id) && row.companyId === companyId);
    if (!offer || offer.status !== "issued") throw new Error("Offer not found.");
    const [first, ...rest] = offer.candidateName.split(" ");
    const candidate = offer.candidateId ? findOfferCandidate(offer.candidateId, companyId) : null;
    const hired = addEmployee({
      firstName: first || "New",
      lastName: rest.join(" ") || "Hire",
      designation: offer.jobTitle,
      department: candidate?.department || text(body.department) || "General",
      managerId: user.employeeId,
      companyId,
    });
    hired.joinDate = offer.joinDate;
    hired.phone = `+91 98${hired.employeeCode.replace(/\D/g, "").slice(-8).padStart(8, "0")}`;
    if (offer.email) hired.email = offer.email;
    applyMonthlyPay(hired, Math.round(offer.annualCtc / 12), Math.round(offer.annualCtc / 12 / 20));
    const login = ensureEmployeeLogin(hired);
    openJoinerOnboarding(hired);
    if (offer.candidateId) markCandidateStage(offer.candidateId, companyId, "joined");
    offer.status = "accepted";
    return `${offer.candidateName} joined. Sign in with ${login.email} and password password.`;
  }

  if (action === "open_cycle") {
    if (!capsFor(user).reviews) {
      throw new Error("You cannot open a review cycle.");
    }
    if (store.cycles.some((row) => row.companyId === companyId && row.status === "open")) {
      throw new Error("Close the open review cycle before starting another.");
    }
    const name = text(body.name) || `Review ${asOfMonth()}`;
    const cycle: ReviewCycle = { id: nextId("cycle"), companyId, name, status: "open" };
    store.cycles.unshift(cycle);
    const people = tenantEmployees(user);
    for (const person of people) {
      const reviewers: { id: string; relation: Review["relation"] }[] = [
        { id: person.id, relation: "self" },
      ];
      if (person.managerId) reviewers.push({ id: person.managerId, relation: "manager" });
      const peer = people.find((other) => other.id !== person.id && other.department === person.department && other.id !== person.managerId);
      if (peer) reviewers.push({ id: peer.id, relation: "peer" });
      for (const reviewer of reviewers) {
        const who = findEmployee(reviewer.id);
        if (!who) continue;
        store.reviews.push({
          id: nextId("rev"),
          companyId,
          cycleId: cycle.id,
          employeeId: person.id,
          employeeName: nameOf(person),
          reviewerId: who.id,
          reviewerName: nameOf(who),
          relation: reviewer.relation,
          score: null,
          comment: "",
          status: "pending",
        });
      }
    }
    return "Review cycle opened. Self, manager, and peer reviews are ready.";
  }

  if (action === "submit_review") {
    const row = store.reviews.find((item) => item.id === text(body.id) && item.reviewerId === user.employeeId);
    if (!row || row.status !== "pending") throw new Error("Review not found.");
    const score = Math.round(Number(body.score));
    if (score < 1 || score > 5) throw new Error("Score must be from 1 to 5.");
    row.score = score;
    row.comment = text(body.comment);
    row.status = "submitted";
    return "Review submitted.";
  }

  if (action === "close_cycle") {
    if (!capsFor(user).reviews) {
      throw new Error("You cannot close a review cycle.");
    }
    const cycle = store.cycles.find((row) => row.id === text(body.id) && row.companyId === companyId);
    if (!cycle || cycle.status !== "open") throw new Error("Review cycle not found.");
    cycle.status = "closed";
    return "Review cycle closed.";
  }

  if (action === "add_project") {
    if (!capsFor(user).projects) throw new Error("Only HR can add a project.");
    const name = text(body.name);
    if (name.length < 2) throw new Error("Enter a project name.");
    store.projects.push({ id: nextId("proj"), companyId, name, billable: body.billable === true, rate: Math.max(0, Math.round(Number(body.rate) || 0)) });
    return "Project added.";
  }

  if (action === "save_rate") {
    if (!capsFor(user).rates) throw new Error("Only HR or Payroll Admin can set a project rate.");
    const project = store.projects.find((row) => row.id === text(body.id) && row.companyId === companyId);
    if (!project) throw new Error("Project not found.");
    project.rate = Math.max(0, Math.round(Number(body.rate) || 0));
    project.billable = project.rate > 0 || project.billable;
    return "Project rate saved.";
  }

  if (action === "log_time") {
    if (!employee) throw new Error("Employee not found.");
    const project = store.projects.find((row) => row.id === text(body.projectId) && row.companyId === companyId);
    const hours = Math.round(Number(body.hours) * 10) / 10;
    const date = text(body.date) || asOfDate();
    if (!project) throw new Error("Choose a project.");
    if (!(hours > 0) || hours > 16) throw new Error("Enter hours between 0 and 16.");
    store.entries.unshift({
      id: nextId("time"),
      companyId,
      employeeId: user.employeeId,
      employeeName: nameOf(employee),
      projectId: project.id,
      projectName: project.name,
      date,
      hours,
      note: text(body.note),
      status: "pending",
    });
    return "Time logged.";
  }

  if (action === "decide_time") {
    const row = store.entries.find((item) => item.id === text(body.id));
    if (!row || !canApproveTime(user, row.employeeId)) throw new Error("Time entry not found.");
    row.status = text(body.decision) === "approved" ? "approved" : "rejected";
    return row.status === "approved" ? "Timesheet approved." : "Timesheet rejected.";
  }

  if (action === "generate_returns") {
    if (!capsFor(user).returns) throw new Error("Only Payroll Admin or the Compliance Officer can generate returns.");
    const month = text(body.month) || asOfMonth();
    const people = tenantEmployees(user).filter((person) => person.status !== "exited");
    const slips = people.map((person) => person.compensation);
    const pf = slips.reduce((sum, pay) => sum + pay.monthlyPf + pay.monthlyEmployerPf, 0);
    const esiPeople = people.filter((person) => person.compensation.monthlyGross <= 21000);
    const esi = esiPeople.reduce((sum, person) => sum + Math.round(person.compensation.monthlyGross * 0.04), 0);
    const pt = slips.reduce((sum, pay) => sum + pay.monthlyPt, 0);
    const tds = slips.reduce((sum, pay) => sum + pay.monthlyTds, 0);
    const rows: [StatutoryReturn["kind"], number, number][] = [
      ["PF", pf, people.length],
      ["ESI", esi, esiPeople.length],
      ["PT", pt, people.length],
      ["TDS", tds, people.length],
    ];
    store.returns = store.returns.filter((row) => !(row.companyId === companyId && row.month === month));
    for (const [kind, amount, count] of rows) {
      const csv = ["code,name,amount", ...people.map((person) => `${person.employeeCode},${nameOf(person)},${kind === "PF" ? person.compensation.monthlyPf : kind === "PT" ? person.compensation.monthlyPt : kind === "TDS" ? person.compensation.monthlyTds : person.compensation.monthlyGross <= 21000 ? Math.round(person.compensation.monthlyGross * 0.0075) : 0}`)].join("\n");
      store.returns.unshift({
        id: nextId("ret"),
        companyId,
        month,
        kind,
        amount,
        employees: count,
        status: "ready",
        csv,
      });
    }
    return `Statutory returns for ${month} are ready to download.`;
  }

  if (action === "file_return") {
    if (!capsFor(user).returns) throw new Error("Only Payroll Admin or the Compliance Officer can file a return.");
    const row = store.returns.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row) throw new Error("Return not found.");
    row.status = "filed";
    return `${row.kind} return marked filed.`;
  }

  if (action === "request_encash") {
    if (!employee) throw new Error("Employee not found.");
    const policy = leavePolicyFor(employee);
    const days = Math.round(Number(body.days));
    if (!policy || days < 1 || days > policy.encashMax) throw new Error(`Encash between 1 and ${policy?.encashMax ?? 0} earned days.`);
    const earned = balancesFor(employee.id).find((row) => row.type === "Earned leave");
    if (!earned || earned.remaining < days) throw new Error("Not enough earned leave to encash.");
    if (store.encashments.some((row) => row.employeeId === employee.id && row.status === "pending")) {
      throw new Error("You already have an encashment waiting for a decision.");
    }
    const amount = Math.round((employee.compensation.monthlyGross / 30) * days);
    store.encashments.unshift({
      id: nextId("enc"),
      companyId,
      employeeId: employee.id,
      employeeName: nameOf(employee),
      days,
      amount,
      month: asOfMonth(),
      status: "pending",
    });
    return "Leave encashment requested.";
  }

  if (action === "decide_encash") {
    if (!capsFor(user).encash) throw new Error("Only HR or Payroll Admin can decide encashment.");
    const row = store.encashments.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row || row.status !== "pending") throw new Error("Encashment request not found.");
    const decision = text(body.decision);
    if (decision !== "approved" && decision !== "rejected") throw new Error("Approve or reject the encashment.");
    if (decision === "approved") {
      const earned = balancesFor(row.employeeId).find((item) => item.type === "Earned leave");
      if (!earned || earned.remaining < row.days) throw new Error("Earned leave is no longer enough.");
      earned.remaining -= row.days;
      earned.used += row.days;
    }
    row.status = decision;
    return decision === "approved" ? "Encashment approved. It will appear on this month's payslip." : "Encashment rejected.";
  }

  if (action === "add_rotation") {
    if (!capsFor(user).shifts) throw new Error("Only HR or the Attendance Admin can add a rotation.");
    const name = text(body.name);
    const shiftIds = text(body.shiftIds).split(",").map((item) => item.trim()).filter(Boolean);
    if (!name || shiftIds.length < 2) throw new Error("Enter a rotation name and at least two shift ids.");
    if (shiftIds.some((id) => !store.shifts.some((shift) => shift.id === id && shift.companyId === companyId))) {
      throw new Error("Every rotation shift must belong to this company.");
    }
    store.rotations.push({ id: nextId("rot"), companyId, name, shiftIds });
    return "Shift rotation saved.";
  }

  if (action === "assign_rotation") {
    if (!capsFor(user).shifts) throw new Error("Only HR or the Attendance Admin can assign a rotation.");
    const target = findEmployee(text(body.employeeId));
    const rotation = store.rotations.find((row) => row.id === text(body.rotationId) && row.companyId === companyId);
    if (!target || !canAccessEmployee(user, target.id) || !rotation) throw new Error("Choose an employee and a rotation.");
    store.rotationAssign = store.rotationAssign.filter((row) => row.employeeId !== target.id);
    store.rotationAssign.push({ companyId, employeeId: target.id, rotationId: rotation.id });
    return `${nameOf(target)} is on the ${rotation.name} rotation.`;
  }

  if (action === "device_punch") {
    if (!capsFor(user).device) throw new Error("Only HR or the Attendance Admin can record a device punch.");
    const target = findEmployee(text(body.employeeId));
    const punch = text(body.punch) === "clock_out" ? "clock_out" : "clock_in";
    if (!target || !canAccessEmployee(user, target.id)) throw new Error("Choose an employee in your company.");
    const { clockAction } = await import("@/lib/data");
    await clockAction(target.id, punch, { device: true });
    store.devicePunches.unshift({
      employeeId: target.id,
      companyId,
      action: punch,
      deviceId: text(body.deviceId) || "BIO-1",
      at: new Date().toISOString(),
    });
    return `${nameOf(target)} ${punch === "clock_in" ? "clocked in" : "clocked out"} from the device.`;
  }

  if (action === "field_ping") {
    if (!employee) throw new Error("Employee not found.");
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error("Share the current location.");
    store.fieldPings.unshift({ employeeId: employee.id, companyId, latitude, longitude, at: new Date().toISOString() });
    store.fieldPings = store.fieldPings.slice(0, 200);
    return "Field location saved.";
  }

  if (action === "generate_24q") {
    if (!capsFor(user).returns) throw new Error("Only Payroll Admin or the Compliance Officer can generate Form 24Q.");
    const month = asOfMonth();
    const monthNumber = Number(month.slice(5, 7));
    const quarter = `${month.slice(0, 4)}-Q${monthNumber >= 4 && monthNumber <= 6 ? 1 : monthNumber <= 9 ? 2 : monthNumber <= 12 && monthNumber >= 10 ? 3 : 4}`;
    const people = tenantEmployees(user).filter((person) => person.status !== "exited");
    const amount = people.reduce((sum, person) => sum + person.compensation.monthlyTds * 3, 0);
    const csv = ["pan,name,tds", ...people.map((person) => `${person.pan},${nameOf(person)},${person.compensation.monthlyTds * 3}`)].join("\n");
    store.form24q = store.form24q.filter((row) => !(row.companyId === companyId && row.quarter === quarter));
    store.form24q.unshift({ id: nextId("q24"), companyId, quarter, amount, status: "ready", csv });
    return `Form 24Q for ${quarter} is ready.`;
  }

  if (action === "file_24q") {
    if (!capsFor(user).returns) throw new Error("Only Payroll Admin or the Compliance Officer can file Form 24Q.");
    const row = store.form24q.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row) throw new Error("Form 24Q not found.");
    row.status = "filed";
    return "Form 24Q marked filed.";
  }

  if (action === "issue_letter") {
    if (!capsFor(user).letters) throw new Error("Only HR can issue a letter.");
    const target = findEmployee(text(body.employeeId));
    const kind = text(body.kind) === "relieving" ? "relieving" : "experience";
    if (!target || !canAccessEmployee(user, target.id)) throw new Error("Choose an employee.");
    if (kind === "relieving" && target.status !== "exited") throw new Error("A relieving letter needs a settled exit.");
    const company = findCompany(companyId);
    store.letters.unshift({
      id: nextId("letter"),
      companyId,
      employeeId: target.id,
      employeeName: nameOf(target),
      kind,
      body: `${kind === "relieving" ? "Relieving letter" : "Experience letter"}\n${company?.legalName ?? ""}\n${nameOf(target)} worked as ${target.designation} in ${target.department}.`,
      signedName: "",
      status: "issued",
    });
    return "Letter issued. The employee can sign it on Workplace.";
  }

  if (action === "sign_letter") {
    const row = store.letters.find((item) => item.id === text(body.id) && item.employeeId === user.employeeId);
    const signedName = text(body.signedName);
    if (!row || row.status !== "issued") throw new Error("Letter not found.");
    if (signedName.length < 3) throw new Error("Type your name to sign.");
    row.signedName = signedName;
    row.status = "signed";
    return "Letter signed.";
  }

  if (action === "calibrate") {
    if (!capsFor(user).calibrate) throw new Error("Only HR or the Performance Manager can calibrate.");
    const target = findEmployee(text(body.employeeId));
    const performance = Math.round(Number(body.performance));
    const potential = Math.round(Number(body.potential));
    if (!target || !canAccessEmployee(user, target.id)) throw new Error("Choose an employee.");
    if (performance < 1 || performance > 3 || potential < 1 || potential > 3) throw new Error("Use 1, 2, or 3 for performance and potential.");
    const boxes = [
      ["Risk", "Inconsistent", "Solid"],
      ["Dilemma", "Core", "High potential"],
      ["Rough diamond", "High performer", "Star"],
    ];
    const box = boxes[potential - 1][performance - 1];
    store.calibrations = store.calibrations.filter((row) => row.employeeId !== target.id);
    store.calibrations.unshift({
      id: nextId("cal"),
      companyId,
      employeeId: target.id,
      employeeName: nameOf(target),
      performance,
      potential,
      box,
    });
    return `${nameOf(target)} is in the ${box} box.`;
  }

  if (action === "open_pip") {
    const target = findEmployee(text(body.employeeId));
    const goal = text(body.goal);
    if (!target || !canAccessEmployee(user, target.id)) throw new Error("Choose an employee.");
    const manager = target.managerId === user.employeeId;
    if (!capsFor(user).calibrate && !manager) throw new Error("Only the manager, HR, or the Performance Manager can open a PIP.");
    if (goal.length < 5) throw new Error("Enter the improvement goal.");
    store.pips.unshift({ id: nextId("pip"), companyId, employeeId: target.id, employeeName: nameOf(target), goal, status: "open" });
    return "PIP opened.";
  }

  if (action === "close_pip") {
    const row = store.pips.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row || row.status !== "open") throw new Error("PIP not found.");
    const target = findEmployee(row.employeeId);
    if (!capsFor(user).calibrate && target?.managerId !== user.employeeId) throw new Error("You cannot close this PIP.");
    row.status = "closed";
    return "PIP closed.";
  }

  throw new Error("Unknown action.");
}

export function financialYear(date = asOfDate()) {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String(start + 1).slice(2)}`;
}

export function form16For(user: AuthUser, employeeId = user.employeeId) {
  if (employeeId !== user.employeeId && !canManagePeople(user)) throw new Error("You can only open your own Form 16.");
  if (!canAccessEmployee(user, employeeId)) throw new Error("Employee not found.");
  const person = findEmployee(employeeId);
  if (!person) throw new Error("Employee not found.");
  const year = financialYear();
  const declaration = store.tax.find((row) => row.employeeId === employeeId && row.financialYear === year);
  const company = findCompany(person.companyId);
  const annualGross = person.compensation.monthlyGross * 12;
  const monthlyTax =
    declaration?.status === "verified" ? estimatedMonthlyTds(person, declaration) : person.compensation.monthlyTds;
  return [
    `Form 16`,
    `Financial year ${year}`,
    `Employer: ${company?.legalName ?? person.companyId}`,
    `Employee: ${nameOf(person)}`,
    `PAN: ${person.pan}`,
    `Annual gross salary: ${annualGross}`,
    `Tax deducted for the year: ${monthlyTax * 12}`,
    `Section 80C declared: ${declaration?.section80c ?? 0}`,
    `Section 80D declared: ${declaration?.section80d ?? 0}`,
    `HRA rent declared: ${declaration?.hraRent ?? 0}`,
    `Declaration status: ${declaration?.status ?? "not submitted"}`,
  ].join("\n");
}

export async function answerWorkplaceQuestion(user: AuthUser, question: string) {
  const q = question.trim().toLowerCase();
  if (q.length < 3) throw new Error("Ask a question about leave, attendance, payroll, or people.");
  const payload = await workplacePayload(user);
  const lines: string[] = [];
  if (q.includes("leave")) {
    const balances = balancesFor(user.employeeId);
    lines.push(`Your leave balances: ${balances.map((row) => `${row.type} ${row.remaining} left`).join(", ")}.`);
    if (payload.leavePolicy) {
      lines.push(`Company policy: casual ${payload.leavePolicy.casual}, sick ${payload.leavePolicy.sick}, earned ${payload.leavePolicy.earned}, maternity ${payload.leavePolicy.maternity ?? 0}, paternity ${payload.leavePolicy.paternity ?? 0}, comp off ${payload.leavePolicy.compOff ?? 0}, accrual ${payload.leavePolicy.accrual}.`);
    }
  }
  if (q.includes("attendance") || q.includes("shift") || q.includes("overtime") || q.includes("clock")) {
    lines.push(`Your shift is ${payload.shift.name}, ${payload.shift.start} to ${payload.shift.end}.`);
    lines.push(`Office geofence: ${payload.policy.radiusMeters} m. Selfie required: ${payload.policy.requireSelfie ? "yes" : "no"}.`);
    const pending = payload.overtime.filter((row) => row.status === "pending").length;
    lines.push(`${pending} overtime record${pending === 1 ? "" : "s"} waiting.`);
  }
  if (q.includes("loan") || q.includes("payroll") || q.includes("salary") || q.includes("tax") || q.includes("form 16")) {
    const loan = payload.loans.find((row) => row.employeeId === user.employeeId);
    lines.push(loan ? `Your loan is ${loan.status}, remaining ${loan.remaining}, EMI ${loan.emi}.` : "You have no loan on file.");
    const tax = payload.tax.find((row) => row.employeeId === user.employeeId);
    lines.push(tax ? `Tax declaration ${tax.financialYear} is ${tax.status}.` : "No tax declaration submitted yet.");
  }
  if (q.includes("who") || q.includes("people") || q.includes("team")) {
    lines.push(`You can see ${payload.people.length} people in your company.`);
  }
  if (q.includes("exit")) {
    const exit = payload.exits.find((row) => row.employeeId === user.employeeId);
    lines.push(exit ? `Your exit is ${exit.status}${exit.settlement != null ? `, settlement ${exit.settlement}` : ""}.` : "You have no open exit.");
  }
  if (q.includes("review") || q.includes("360")) {
    const pending = payload.reviews.filter((row) => row.reviewerId === user.employeeId && row.status === "pending").length;
    lines.push(`${pending} review${pending === 1 ? "" : "s"} waiting on you.`);
  }
  if (q.includes("time") || q.includes("project") || q.includes("timesheet")) {
    const hours = payload.entries.filter((row) => row.employeeId === user.employeeId).reduce((sum, row) => sum + row.hours, 0);
    lines.push(`You have logged ${hours} hours.`);
  }
  if (q.includes("offer") || q.includes("hiring") || q.includes("candidate")) {
    lines.push(`${payload.offers.filter((row) => row.status === "issued").length} offers are waiting, and ${payload.candidates.length} candidates can receive an offer.`);
  }
  if (q.includes("statutory") || q.includes("pf") || q.includes("esi") || q.includes("return") || q.includes("24q")) {
    const ready = payload.returns.filter((row) => row.status === "ready").length;
    lines.push(payload.returns.length ? `${ready} statutory returns are ready to file.` : "No statutory return has been generated yet.");
    const quarter = payload.form24q[0];
    lines.push(quarter ? `Form 24Q ${quarter.quarter} is ${quarter.status}.` : "Form 24Q has not been generated yet.");
  }
  if (q.includes("encash")) {
    const row = payload.encashments.find((item) => item.employeeId === user.employeeId);
    lines.push(row ? `Your encashment is ${row.status} for ${row.days} days.` : "You have no encashment request.");
  }
  if (q.includes("letter") || q.includes("sign")) {
    const row = payload.letters.find((item) => item.employeeId === user.employeeId);
    lines.push(row ? `Your ${row.kind} letter is ${row.status}.` : "You have no letter waiting.");
  }
  if (q.includes("pip") || q.includes("calibrat") || q.includes("9")) {
    const box = payload.calibrations.find((item) => item.employeeId === user.employeeId);
    const pip = payload.pips.find((item) => item.employeeId === user.employeeId && item.status === "open");
    lines.push(box ? `Your 9-box is ${box.box}.` : "You have no calibration yet.");
    lines.push(pip ? `An open PIP asks for: ${pip.goal}.` : "You have no open PIP.");
  }
  if (!lines.length) {
    lines.push("I can answer from your live records about leave, attendance, shifts, overtime, loans, tax, exit, offers, reviews, timesheets, statutory returns, encashment, letters, PIP, and people.");
  }
  return { answer: lines.join(" "), sources: ["Leave balances", "Attendance policy", "Payroll records", "Company directory"] };
}

export function snapshotWorkplace() {
  ensureWorkplaceSeed();
  return structuredClone(store);
}

export function restoreWorkplace(snapshot: Partial<Store> | undefined) {
  store = snapshot ? { ...emptyStore(), ...structuredClone(snapshot) } : emptyStore();
  const fresh = emptyStore();
  for (const key of Object.keys(fresh) as (keyof Store)[]) {
    if (key === "seq") continue;
    if (!Array.isArray(store[key])) store[key] = fresh[key] as never;
  }
  ensureWorkplaceSeed();
}
