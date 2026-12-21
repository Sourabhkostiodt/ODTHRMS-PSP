import { jsonOk, simulateLatency } from "@/lib/api";
import { payrollErrorResponse, requirePayrollUser } from "@/lib/payroll-access";
import { loadSampleAchData } from "@/lib/payroll-runs";

/** Fills sandbox bank details so the ACH flow can be tried without real accounts. */
export async function POST() {
  await simulateLatency();
  const auth = await requirePayrollUser((access) => access.canConfigure);
  if (auth.error) return auth.error;

  try {
    return jsonOk(loadSampleAchData(auth.user));
  } catch (error) {
    return payrollErrorResponse(error);
  }
}
