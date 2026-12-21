import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import {
  payrollErrorResponse,
  requirePayrollUser,
  type PayrollAccess,
} from "@/lib/payroll-access";
import {
  approveRun,
  cancelRun,
  generateAchForRun,
  markSentToBank,
  releaseRun,
  runDetail,
} from "@/lib/payroll-runs";

type Context = { params: Promise<{ id: string }> };

type ActionBody = {
  action?: "approve" | "generate_ach" | "mark_sent" | "release" | "cancel";
  effectiveDate?: string;
  reference?: string;
  reason?: string;
};

const GUARDS: Record<NonNullable<ActionBody["action"]>, (access: PayrollAccess) => boolean> = {
  approve: (access) => access.canApprove,
  generate_ach: (access) => access.canExport,
  mark_sent: (access) => access.canExport,
  release: (access) => access.canApprove,
  cancel: (access) => access.canPrepare || access.canApprove,
};

export async function GET(_request: Request, context: Context) {
  await simulateLatency();
  const auth = await requirePayrollUser();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    return jsonOk({ data: runDetail(id, auth.user.companyId), access: auth.access });
  } catch (error) {
    return payrollErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  await simulateLatency();

  let body: ActionBody;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }
  const action = body.action;
  if (!action || !(action in GUARDS)) {
    return jsonError(400, "VALIDATION_ERROR", "Unknown pay run action.");
  }

  const auth = await requirePayrollUser(GUARDS[action]);
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const { id } = await context.params;
    switch (action) {
      case "approve":
        approveRun(user, id);
        break;
      case "generate_ach":
        generateAchForRun(user, id, body.effectiveDate);
        break;
      case "mark_sent":
        markSentToBank(user, id, body.reference ?? "");
        break;
      case "release":
        releaseRun(user, id, body.reference ?? "");
        break;
      case "cancel":
        cancelRun(user, id, body.reason ?? "");
        break;
    }
    return jsonOk({ data: runDetail(id, user.companyId), access: auth.access });
  } catch (error) {
    return payrollErrorResponse(error);
  }
}
