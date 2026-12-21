import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { companyForUser } from "@/lib/companies";
import {
  payrollAccess,
  payrollErrorResponse,
  requirePayrollUser,
  type PayrollAccess,
} from "@/lib/payroll-access";
import { rebuildPayslips } from "@/lib/payroll";
import { monthHasActiveRun } from "@/lib/payroll-runs";
import {
  listRevisions,
  listSalaryRows,
  proposeRevision,
  reviewRevision,
  salarySummary,
  verifyAll,
  verifyEmployee,
} from "@/lib/salary-structures";
import type { AuthUser } from "@/lib/types";

type Action = "propose" | "review" | "verify" | "verify_all";

type Body = {
  action?: Action;
  employeeId?: string;
  revisionId?: string;
  decision?: "approve" | "reject";
  note?: string;
  reason?: string;
  effectiveMonth?: string;
  basic?: number;
  hra?: number;
  specialAllowance?: number;
  monthlyTds?: number;
  monthlyPt?: number;
};

const GUARDS: Record<Action, (access: PayrollAccess) => boolean> = {
  propose: (access) => access.canPrepare,
  review: (access) => access.canApprove,
  verify: (access) => access.canApprove,
  verify_all: (access) => access.canApprove,
};

function snapshot(user: AuthUser) {
  const rows = listSalaryRows(user.companyId);
  return {
    company: companyForUser(user).legalName,
    rows,
    summary: salarySummary(rows),
    revisions: listRevisions(user.companyId),
    access: payrollAccess(user),
    youId: user.id,
    youEmployeeId: user.employeeId,
  };
}

export async function GET() {
  await simulateLatency();
  const auth = await requirePayrollUser();
  if (auth.error) return auth.error;
  return jsonOk(snapshot(auth.user));
}

export async function POST(request: Request) {
  await simulateLatency();

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }
  const action = body.action;
  if (!action || !(action in GUARDS)) {
    return jsonError(400, "VALIDATION_ERROR", "Unknown salary action.");
  }

  const auth = await requirePayrollUser(GUARDS[action]);
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    let message = "";
    switch (action) {
      case "propose": {
        const month = body.effectiveMonth ?? "";
        if (month && monthHasActiveRun(user.companyId, month)) {
          return jsonError(
            409,
            "MONTH_LOCKED",
            "A pay run already exists for that month. Cancel it first, or choose a later effective month.",
          );
        }
        proposeRevision(user, {
          employeeId: body.employeeId ?? "",
          effectiveMonth: month,
          reason: body.reason ?? "",
          basic: Number(body.basic),
          hra: Number(body.hra),
          specialAllowance: Number(body.specialAllowance),
          monthlyTds: Number(body.monthlyTds),
          monthlyPt: Number(body.monthlyPt),
        });
        message = "Salary change submitted for approval.";
        break;
      }
      case "review": {
        const decision = body.decision === "reject" ? "reject" : "approve";
        const pending = listRevisions(user.companyId).find((row) => row.id === body.revisionId);
        if (decision === "approve" && pending && monthHasActiveRun(user.companyId, pending.effectiveMonth)) {
          return jsonError(
            409,
            "MONTH_LOCKED",
            "A pay run already exists for the effective month. Cancel that pay run first so it can pick up the new salary.",
          );
        }
        reviewRevision(user, body.revisionId ?? "", decision, body.note ?? "");
        if (decision === "approve") rebuildPayslips();
        message = decision === "approve" ? "Salary change approved and applied." : "Salary change rejected.";
        break;
      }
      case "verify":
        verifyEmployee(user, body.employeeId ?? "");
        message = "Salary structure verified.";
        break;
      case "verify_all": {
        const count = verifyAll(user);
        const ownLeft = listSalaryRows(user.companyId).some(
          (row) => row.employeeId === user.employeeId && row.verification.state !== "verified",
        );
        message = count ? `${count} salary structures verified.` : "Everything was already verified.";
        if (ownLeft) message += " Your own salary needs to be verified by another approver.";
        break;
      }
    }
    return jsonOk({ ...snapshot(user), message });
  } catch (error) {
    return payrollErrorResponse(error);
  }
}
