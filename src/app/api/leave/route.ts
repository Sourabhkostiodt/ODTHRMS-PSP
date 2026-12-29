import {
  applyLeave,
  availableBalancesFor,
  decideLeave,
  leaveRequests,
  syncLeaveStatuses,
} from "@/lib/data";
import {
  canApproveAnyLeave,
  canDecideLeave,
  canSeeLeaveRequest,
  leaveApproverName,
} from "@/lib/leave-access";
import { jsonError, jsonOk, requireUser, requireWritableUser, simulateLatency } from "@/lib/api";
import { rebuildPayslips } from "@/lib/payroll";
import { canApplyLeave, roleIdsOf } from "@/lib/permissions/engine";
import { ensureWorkplaceSeed } from "@/lib/workplace";
import type { AuthUser, LeaveType } from "@/lib/types";

function payloadFor(user: AuthUser) {
  ensureWorkplaceSeed();
  syncLeaveStatuses();
  const visible = leaveRequests
    .filter((item) => canSeeLeaveRequest(user, item.employeeId))
    .map((item) => ({ ...item, approverName: leaveApproverName(item) }))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const mine = visible.filter((item) => item.employeeId === user.employeeId);
  const team = visible.filter((item) => item.employeeId !== user.employeeId);
  const forMe = team.filter((item) => canDecideLeave(user, item.employeeId));
  const pendingForMe = forMe.filter((item) => item.status === "pending");
  const decided = forMe
    .filter((item) => item.status !== "pending")
    .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""));
  return {
    balances: availableBalancesFor(user.employeeId),
    mine,
    team,
    pendingForMe,
    decided,
    meta: {
      pendingCount: pendingForMe.length,
      canApply: canApplyLeave(roleIdsOf(user)),
      canApprove: canApproveAnyLeave(user),
    },
  };
}

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") ?? "all";
  const status = searchParams.get("status");

  const data = payloadFor(auth.user);
  let requests =
    scope === "mine" ? data.mine : scope === "approve" ? data.pendingForMe : [...data.mine, ...data.team];
  if (status) requests = requests.filter((item) => item.status === status);

  return jsonOk({
    balances: data.balances,
    requests,
    mine: data.mine,
    team: data.team,
    pendingForMe: data.pendingForMe,
    decided: data.decided,
    meta: data.meta,
  });
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireWritableUser();
  if (auth.error) return auth.error;
  if (!canApplyLeave(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Your roles are read-only, so you cannot apply for leave.");
  }

  const body = (await request.json().catch(() => null)) as {
    type?: LeaveType;
    from?: string;
    to?: string;
    reason?: string;
  } | null;

  if (!body?.type || !body.from) {
    return jsonError(400, "LEAVE_APPLY_FAILED", "Leave type and start date are required.");
  }

  try {
    const created = applyLeave({
      employeeId: auth.user.employeeId,
      type: body.type,
      from: body.from,
      to: body.to ?? body.from,
      reason: body.reason ?? "",
    });
    return jsonOk({
      ...payloadFor(auth.user),
      request: created,
      message: "Leave request submitted.",
    });
  } catch (error) {
    return jsonError(
      400,
      "LEAVE_APPLY_FAILED",
      error instanceof Error ? error.message : "Could not apply leave.",
    );
  }
}

export async function PATCH(request: Request) {
  await simulateLatency(40);
  const auth = await requireWritableUser();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    requestId?: string;
    decision?: "approved" | "rejected" | "cancelled";
    comment?: string;
  } | null;

  if (!body?.requestId || !body.decision) {
    return jsonError(400, "INVALID_BODY", "Request id and decision are required.");
  }

  try {
    const updated = decideLeave({
      requestId: body.requestId,
      decision: body.decision,
      actor: auth.user,
      comment: body.comment,
    });
    rebuildPayslips();
    return jsonOk({
      ...payloadFor(auth.user),
      request: updated,
      message:
        body.decision === "approved"
          ? "Leave approved."
          : body.decision === "rejected"
            ? "Leave rejected."
            : "Leave cancelled.",
    });
  } catch (error) {
    return jsonError(
      400,
      "LEAVE_DECIDE_FAILED",
      error instanceof Error ? error.message : "Could not update leave.",
    );
  }
}
