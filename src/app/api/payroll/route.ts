import { isAdminRole } from "@/lib/roles";
import { jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { payrollAccess } from "@/lib/payroll-access";
import {
  canReadPayslip,
  latestFor,
  latestPayMonth,
  payrollTotals,
  payslips,
  rebuildPayslips,
} from "@/lib/payroll";
import { monthLabel } from "@/lib/clock";
import { canAccessEmployee, companyProfileFor, isPlatformViewer, viewerCompanyId } from "@/lib/tenant";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  rebuildPayslips();

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") ?? "mine";
  const employeeId = searchParams.get("employeeId");
  const canSeeAll = isAdminRole(auth.user.role, auth.user.roles);

  let rows = payslips;
  if (!canSeeAll || scope === "mine") {
    rows = rows.filter((item) => item.employeeId === auth.user.employeeId);
  } else if (employeeId) {
    rows = rows.filter((item) => item.employeeId === employeeId);
  }

  // Company-wide views stay inside the viewer's own company.
  rows = rows.filter(
    (item) => canAccessEmployee(auth.user, item.employeeId) && canReadPayslip(item, auth.user),
  );

  return jsonOk({
    data: rows,
    latest: latestFor(auth.user.employeeId),
    totals: canSeeAll
      ? payrollTotals(
          latestPayMonth(),
          isPlatformViewer(auth.user) ? undefined : viewerCompanyId(auth.user),
        )
      : null,
    meta: {
      note: `Payslips are processed for the ${monthLabel(latestPayMonth())} cycle. Earlier months stay on file. Figures follow the employee salary structure, with loss of pay applied where attendance was short.`,
      currency: "INR",
      canSeeAll,
      canManageRuns: payrollAccess(auth.user).canView,
      company: companyProfileFor(auth.user.companyId),
    },
  });
}
