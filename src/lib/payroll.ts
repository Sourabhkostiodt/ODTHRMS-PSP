import { isAdminRole } from "@/lib/roles";
import { employees, findEmployee } from "@/lib/data";
import { canAccessEmployee } from "@/lib/tenant";
import { compensationForMonth } from "@/lib/salary-structures";
import type { AuthUser, Employee, PayrollTotals, Payslip } from "@/lib/types";

const CYCLES = [
  {
    month: "2025-12",
    payPeriod: "Dec 2025",
    workingDays: 22,
    paymentDate: "2025-12-31",
  },
  {
    month: "2026-01",
    payPeriod: "Jan 2026",
    workingDays: 22,
    paymentDate: "2026-01-31",
  },
  {
    month: "2026-02",
    payPeriod: "Feb 2026",
    workingDays: 20,
    paymentDate: "2026-02-27",
  },
] as const;

export const LATEST_PAY_MONTH = "2026-02";

function attendanceFor(employeeId: string, month: string, workingDays: number) {
  if (employeeId === "emp-004" && month === "2026-02") {
    return { paidDays: 18, lopDays: 2 };
  }
  return { paidDays: workingDays, lopDays: 0 };
}

function prorate(amount: number, paidDays: number, workingDays: number) {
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
  cycle: (typeof CYCLES)[number],
  ytd: Payslip["ytd"],
): { slip: Payslip; ytd: Payslip["ytd"] } {
  const { paidDays, lopDays } = attendanceFor(
    employee.id,
    cycle.month,
    cycle.workingDays,
  );
  const pay = compensationForMonth(employee, cycle.month);
  const basic = prorate(pay.basic, paidDays, cycle.workingDays);
  const hra = prorate(pay.hra, paidDays, cycle.workingDays);
  const special = prorate(pay.specialAllowance, paidDays, cycle.workingDays);
  const pf = Math.round(basic * 0.12);
  const professionalTax = paidDays > 0 ? pay.monthlyPt : 0;
  const tax = prorate(pay.monthlyTds, paidDays, cycle.workingDays);
  const grossPay = basic + hra + special;
  const deductions = pf + professionalTax + tax;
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
      workingDays: cycle.workingDays,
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
        { label: "Provident fund", amount: pf, type: "deduction" },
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
  return employees
    .flatMap((employee) => {
      let ytd = openingYtd(employee);
      return CYCLES.map((cycle) => {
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

export function latestFor(employeeId: string) {
  return (
    payslips.find(
      (slip) => slip.employeeId === employeeId && slip.month === LATEST_PAY_MONTH,
    ) ??
    payslips.find((slip) => slip.employeeId === employeeId) ??
    null
  );
}

export function payrollTotals(month = LATEST_PAY_MONTH, companyId?: string): PayrollTotals {
  const rows = payslips.filter(
    (slip) =>
      slip.month === month &&
      (!companyId || (findEmployee(slip.employeeId)?.companyId ?? "co-odt") === companyId),
  );
  return {
    month,
    payPeriod: rows[0]?.payPeriod ?? month,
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
  return isAdminRole(viewer.role) && canAccessEmployee(viewer, slip.employeeId);
}
