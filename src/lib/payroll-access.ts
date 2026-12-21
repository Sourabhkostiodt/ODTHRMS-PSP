import type { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { PayrollRunError } from "@/lib/payroll-runs";
import { can, roleIdsOf } from "@/lib/permissions/engine";
import { SalaryError } from "@/lib/salary-structures";
import type { AuthUser } from "@/lib/types";

export type PayrollAccess = {
  canView: boolean;
  canPrepare: boolean;
  canApprove: boolean;
  canExport: boolean;
  canConfigure: boolean;
};

export function payrollAccess(user: AuthUser): PayrollAccess {
  const ids = roleIdsOf(user);
  const canPrepare = can(ids, "payroll", "edit");
  const canApprove = can(ids, "payroll", "approve");
  const canExport = can(ids, "payroll", "export");
  const canConfigure = can(ids, "payroll", "configure");
  return {
    canView: canPrepare || canApprove || canExport || canConfigure,
    canPrepare,
    canApprove,
    canExport,
    canConfigure,
  };
}

type Guard = (access: PayrollAccess) => boolean;

type PayrollAuth =
  | { error: NextResponse; user?: undefined; access?: undefined }
  | { error?: undefined; user: AuthUser; access: PayrollAccess };

/** Resolve the signed-in user and enforce a payroll permission in one step. */
export async function requirePayrollUser(
  allowed: Guard = (access) => access.canView,
): Promise<PayrollAuth> {
  const auth = await requireUser();
  if (auth.error) return { error: auth.error };
  const access = payrollAccess(auth.user);
  if (!allowed(access)) {
    return {
      error: jsonError(403, "FORBIDDEN", "Your role does not allow this payroll action."),
    };
  }
  return { user: auth.user, access };
}

export function payrollErrorResponse(error: unknown) {
  if (error instanceof PayrollRunError || error instanceof SalaryError) {
    return jsonError(error.status, error.code, error.message);
  }
  console.error("Payroll run request failed", error);
  return jsonError(500, "INTERNAL_ERROR", "Could not complete the payroll request.");
}
