import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { payrollErrorResponse, requirePayrollUser } from "@/lib/payroll-access";
import { saveEmployeeBank } from "@/lib/payroll-runs";

export async function PUT(request: Request) {
  await simulateLatency();
  const auth = await requirePayrollUser((access) => access.canConfigure);
  if (auth.error) return auth.error;

  let body: { employeeId?: string; routingNumber?: string; accountNumber?: string; accountType?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }
  if (!body.employeeId) {
    return jsonError(400, "VALIDATION_ERROR", "Choose an employee.");
  }

  try {
    const bank = saveEmployeeBank(auth.user, {
      employeeId: body.employeeId,
      routingNumber: body.routingNumber ?? "",
      accountNumber: body.accountNumber ?? "",
      accountType: body.accountType ?? "",
    });
    return jsonOk({ employeeId: body.employeeId, bank });
  } catch (error) {
    return payrollErrorResponse(error);
  }
}
