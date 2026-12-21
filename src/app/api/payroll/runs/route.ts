import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { payrollErrorResponse, requirePayrollUser } from "@/lib/payroll-access";
import {
  availableMonths,
  createRun,
  getAchSettings,
  listEmployeeBanks,
  listRuns,
  maskSettings,
  settingsIssues,
  summarize,
} from "@/lib/payroll-runs";

export async function GET() {
  await simulateLatency();
  const auth = await requirePayrollUser();
  if (auth.error) return auth.error;
  const { user, access } = auth;

  return jsonOk({
    runs: listRuns(user.companyId),
    months: availableMonths(user.companyId),
    settings: maskSettings(getAchSettings(user.companyId)),
    settingsIssues: settingsIssues(user.companyId),
    employees: listEmployeeBanks(user.companyId),
    access,
  });
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requirePayrollUser((access) => access.canPrepare);
  if (auth.error) return auth.error;

  let body: { month?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }
  if (!body.month || !/^\d{4}-\d{2}$/.test(body.month)) {
    return jsonError(400, "VALIDATION_ERROR", "Choose a pay month (YYYY-MM).");
  }

  try {
    const run = createRun(auth.user, body.month);
    return jsonOk({ data: summarize(run) }, { status: 201 });
  } catch (error) {
    return payrollErrorResponse(error);
  }
}
