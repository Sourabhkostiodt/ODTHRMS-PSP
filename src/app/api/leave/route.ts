import { isAdminRole } from "@/lib/roles";
import {
  applyLeave,
  balancesFor,
  decideLeave,
  findEmployee,
  leaveRequests,
} from "@/lib/data";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { canAccessEmployee } from "@/lib/tenant";
import type { AuthUser, LeaveType } from "@/lib/types";

function canSeeRequest(actorId: string, role: string, requestEmployeeId: string) {
  if (isAdminRole(role)) return true;
  if (requestEmployeeId === actorId) return true;
  const employee = findEmployee(requestEmployeeId);
  return employee?.managerId === actorId;
}

function payloadFor(user: AuthUser) {
  const mine = leaveRequests.filter((item) => item.employeeId === user.employeeId);
  const team = leaveRequests.filter(
    (item) =>
      item.employeeId !== user.employeeId &&
      canAccessEmployee(user, item.employeeId) &&
      canSeeRequest(user.employeeId, user.role, item.employeeId),
  );
  const pendingForMe = leaveRequests.filter((item) => {
    if (item.status !== "pending" || item.employeeId === user.employeeId) return false;
    if (!canAccessEmployee(user, item.employeeId)) return false;
    if (isAdminRole(user.role)) return true;
    return (
      item.approverId === user.employeeId ||
      findEmployee(item.employeeId)?.managerId === user.employeeId
    );
  });
  return {
    balances: balancesFor(user.employeeId),
    mine,
    team,
    pendingForMe,
    meta: {
      pendingCount: pendingForMe.length,
      canApprove: isAdminRole(user.role) || pendingForMe.length > 0 || Boolean(findEmployee(user.employeeId)),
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
    meta: data.meta,
  });
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    type?: LeaveType;
    from?: string;
    to?: string;
    reason?: string;
  } | null;

  try {
    const created = applyLeave({
      employeeId: auth.user.employeeId,
      type: body?.type ?? "casual",
      from: body?.from ?? "",
      to: body?.to ?? "",
      reason: body?.reason ?? "",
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
  const auth = await requireUser();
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
