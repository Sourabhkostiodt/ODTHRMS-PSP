import { findEmployee } from "@/lib/data";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { canReadPayslip, getPayslip } from "@/lib/payroll";
import { companyProfileFor } from "@/lib/tenant";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const slip = getPayslip(id);
  if (!slip) {
    return jsonError(404, "NOT_FOUND", "Payslip not found.");
  }
  if (!canReadPayslip(slip, auth.user)) {
    return jsonError(403, "FORBIDDEN", "You can only open your own payslip.");
  }

  return jsonOk({
    data: slip,
    company: companyProfileFor(findEmployee(slip.employeeId)?.companyId),
  });
}
