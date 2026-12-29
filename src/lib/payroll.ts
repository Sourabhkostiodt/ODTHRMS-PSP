import { isAdminRole } from "@/lib/roles";
import {
  attendanceRecordedInMonth,
  employees,
  findEmployee,
  getAttendance,
  holidaysForCompany,
} from "@/lib/data";
import { canAccessEmployee } from "@/lib/tenant";
import { compensationForMonth } from "@/lib/salary-structures";
import { payrollAdjustments } from "@/lib/workplace";
import { asOfDate, asOfMonth, daysInMonth, monthsThrough, shortMonthLabel } from "@/lib/clock";
import type { AuthUser, Employee, PayrollTotals, Payslip } from "@/lib/types";

/** First stored cycle. Later months are generated through the current month and kept. */
export const FIRST_PAY_MONTH = "2025-12";

type PayCycle = {
  month: string;
  payPeriod: string;
  workingDays: number;
  paymentDate: string;
};

function weekdayUtc(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function workingDaysFor(month: string, companyId?: string | null) {
  const last = daysInMonth(month);
  const calendar = holidaysForCompany(companyId);
  let count = 0;
  for (let day = 1; day <= last; day += 1) {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    const weekday = weekdayUtc(date);
    if (weekday === 0 || weekday === 6) continue;
    if (calendar.some((item) => item.date === date && item.type !== "optional")) continue;
    count += 1;
  }
  return count;
}

function cycles(): PayCycle[] {
  return monthsThrough(FIRST_PAY_MONTH, asOfMonth()).map((month) => {
    const last = String(daysInMonth(month)).padStart(2, "0");
    return {
      month,
      payPeriod: shortMonthLabel(month),
      workingDays: workingDaysFor(month),
      paymentDate: month === "2026-02" ? "2026-02-27" : `${month}-${last}`,
    };
  });
}

/** Latest payslip month. Always the real current month. */
export function latestPayMonth() {
  return asOfMonth();
}

/** @deprecated Use latestPayMonth(). Snapshot kept for older imports during the calendar switch. */
export const LATEST_PAY_MONTH = asOfMonth();

function attendanceFor(employeeId: string, month: string, workingDays: number) {
  // Closed months without recorded punches stay fully paid. The open month uses live attendance.
  if (month < asOfMonth() && !attendanceRecordedInMonth(employeeId, month)) {
    return { paidDays: workingDays, lopDays: 0 };
  }
  const summary = getAttendance(employeeId, month);
  const today = asOfDate();
  const counted = summary.days.filter(
    (day) => (month < asOfMonth() || day.date <= today) && day.note !== "Upcoming",
  );
  const lopDays =
    counted.filter((day) => day.status === "absent" && day.note !== "Not in yet").length +
    counted.filter((day) => day.status === "half_day").length * 0.5;
  const paidDays = Math.max(0, Math.round((workingDays - lopDays) * 10) / 10);
  return { paidDays, lopDays };
}

function prorate(amount: number, paidDays: number, workingDays: number) {
  if (workingDays <= 0) return 0;
  return Math.round((amount * paidDays) / workingDays);
}

function openingYtd(employee: Employee): Payslip["ytd"] {
  // Year-to-date history before the first slip uses the original (pre-revision) structure.
  const pay = compensationForMonth(employee, "0000-00");
  const monthsBeforeFirstSlip = 8;
  const gross = pay.monthlyGross * monthsBeforeFirstSlip;
  const pf = pay.monthlyPf * monthsBeforeFirstSlip;
  const tax = pay.monthlyTds * monthsBeforeFirstSlip;
  const deductions = pf + pay.monthlyPt * monthsBeforeFirstSlip + tax;
  return { gross, deductions, tax, pf, net: gross - deductions };
}

function buildSlip(
  employee: Employee,
  cycle: PayCycle,
  ytd: Payslip["ytd"],
): { slip: Payslip; ytd: Payslip["ytd"] } {
  const workingDays = workingDaysFor(cycle.month, employee.companyId);
  const { paidDays, lopDays } = attendanceFor(employee.id, cycle.month, workingDays);
  const pay = compensationForMonth(employee, cycle.month);
  const basic = prorate(pay.basic, paidDays, workingDays);
  const hra = prorate(pay.hra, paidDays, workingDays);
  const special = prorate(pay.specialAllowance, paidDays, workingDays);
  const pf = Math.round(basic * 0.12);
  const professionalTax = paidDays > 0 ? pay.monthlyPt : 0;
  const extra = payrollAdjustments(employee.id, cycle.month);
  const tax = prorate(extra.monthlyTds ?? pay.monthlyTds, paidDays, cycle.workingDays);
  const grossPay = basic + hra + special + extra.overtimePay + extra.encashmentPay;
  const deductions = pf + professionalTax + tax + extra.loanEmi;
  const netPay = grossPay - deductions;
  const employerPf = pf;
  const gratuity = Math.round(basic * 0.0481);
  const nextYtd = {
    gross: ytd.gross + grossPay,
    deductions: ytd.deductions + deductions,
    tax: ytd.tax + tax,
    pf: ytd.pf + pf,
    net: ytd.net + netPay,
  };

  return {
    ytd: nextYtd,
    slip: {
      id: `pay-${employee.id}-${cycle.month}`,
      employeeId: employee.id,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      employeeCode: employee.employeeCode,
      designation: employee.designation,
      department: employee.department,
      location: employee.location,
      pan: employee.pan,
      uan: employee.uan,
      pfNumber: employee.pfNumber,
      month: cycle.month,
      payPeriod: cycle.payPeriod,
      paymentDate: cycle.paymentDate,
      workingDays,
      paidDays,
      lopDays,
      grossPay,
      deductions,
      netPay,
      currency: "INR",
      status: "processed",
      components: [
        { label: "Basic", amount: basic, type: "earning" },
        { label: "House rent allowance", amount: hra, type: "earning" },
        { label: "Special allowance", amount: special, type: "earning" },
        ...(extra.overtimePay ? [{ label: "Overtime", amount: extra.overtimePay, type: "earning" as const }] : []),
        ...(extra.encashmentPay ? [{ label: "Leave encashment", amount: extra.encashmentPay, type: "earning" as const }] : []),
        { label: "Provident fund", amount: pf, type: "deduction" },
        ...(extra.loanEmi ? [{ label: "Loan EMI", amount: extra.loanEmi, type: "deduction" as const }] : []),
        { label: "Professional tax", amount: professionalTax, type: "deduction" },
        { label: "Tax deducted at source", amount: tax, type: "deduction" },
      ],
      employerContributions: [
        { label: "Employer PF", amount: employerPf },
        { label: "Gratuity", amount: gratuity },
      ],
      ytd: nextYtd,
      bankName: employee.bank.name,
      accountMasked: employee.bank.accountMasked,
      ifsc: employee.bank.ifsc,
    },
  };
}

function buildPayslips(): Payslip[] {
  const payCycles = cycles();
  return employees
    .flatMap((employee) => {
      let ytd = openingYtd(employee);
      return payCycles.map((cycle) => {
        const built = buildSlip(employee, cycle, ytd);
        ytd = built.ytd;
        return built.slip;
      });
    })
    .sort((a, b) => b.month.localeCompare(a.month) || a.employeeName.localeCompare(b.employeeName));
}

export let payslips: Payslip[] = buildPayslips();

/** Recalculate every payslip, e.g. after a salary structure change is approved or data is restored. */
export function rebuildPayslips() {
  payslips = buildPayslips();
}

export function getPayslip(id: string) {
  return payslips.find((slip) => slip.id === id) ?? null;
}

export function slipsFor(employeeId: string) {
  return payslips
    .filter((slip) => slip.employeeId === employeeId)
    .sort((a, b) => b.month.localeCompare(a.month));
}

export function latestFor(employeeId: string) {
  const month = latestPayMonth();
  return (
    payslips.find((slip) => slip.employeeId === employeeId && slip.month === month) ??
    payslips.find((slip) => slip.employeeId === employeeId) ??
    null
  );
}

export function payrollTotals(month = latestPayMonth(), companyId?: string): PayrollTotals {
  const rows = payslips.filter(
    (slip) =>
      slip.month === month &&
      (!companyId || (findEmployee(slip.employeeId)?.companyId ?? "co-odt") === companyId),
  );
  return {
    month,
    payPeriod: rows[0]?.payPeriod ?? shortMonthLabel(month),
    employees: rows.length,
    gross: rows.reduce((sum, slip) => sum + slip.grossPay, 0),
    deductions: rows.reduce((sum, slip) => sum + slip.deductions, 0),
    net: rows.reduce((sum, slip) => sum + slip.netPay, 0),
  };
}

export function canReadPayslip(
  slip: Payslip,
  viewer: Pick<AuthUser, "role" | "roles" | "companyId" | "employeeId">,
) {
  if (slip.employeeId === viewer.employeeId) return true;
  return isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, slip.employeeId);
}
