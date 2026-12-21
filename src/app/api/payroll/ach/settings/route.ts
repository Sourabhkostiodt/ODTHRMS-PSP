import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import type { AchSettings } from "@/lib/ach";
import { payrollErrorResponse, requirePayrollUser } from "@/lib/payroll-access";
import {
  getAchSettings,
  maskSettings,
  saveAchSettings,
  settingsIssues,
} from "@/lib/payroll-runs";

export async function GET() {
  await simulateLatency();
  const auth = await requirePayrollUser();
  if (auth.error) return auth.error;
  return jsonOk({
    settings: maskSettings(getAchSettings(auth.user.companyId)),
    issues: settingsIssues(auth.user.companyId),
  });
}

export async function PUT(request: Request) {
  await simulateLatency();
  const auth = await requirePayrollUser((access) => access.canConfigure);
  if (auth.error) return auth.error;

  let body: Partial<AchSettings>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    saveAchSettings(auth.user.companyId, body);
    return jsonOk({
      settings: maskSettings(getAchSettings(auth.user.companyId)),
      issues: settingsIssues(auth.user.companyId),
    });
  } catch (error) {
    return payrollErrorResponse(error);
  }
}
