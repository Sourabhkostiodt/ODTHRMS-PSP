import { isAdminRole } from "@/lib/roles";
import {
  attendanceRequests,
  clockAction,
  decideAttendanceRequest,
  findEmployee,
  getAttendance,
  getClockSession,
  submitAttendanceRequest,
} from "@/lib/data";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { canAccessEmployee } from "@/lib/tenant";
import type { AttendanceRequest, AuthUser } from "@/lib/types";

function requestsFor(user: AuthUser) {
  return attendanceRequests.filter((item) => {
    if (!canAccessEmployee(user, item.employeeId)) return false;
    if (isAdminRole(user.role)) return true;
    if (item.employeeId === user.employeeId) return true;
    return findEmployee(item.employeeId)?.managerId === user.employeeId;
  });
}

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId") ?? auth.user.employeeId;
  if (employeeId !== auth.user.employeeId && !canAccessEmployee(auth.user, employeeId)) {
    return jsonError(403, "FORBIDDEN", "You can only view your own attendance.");
  }
  if (
    employeeId !== auth.user.employeeId &&
    !isAdminRole(auth.user.role) &&
    findEmployee(employeeId)?.managerId !== auth.user.employeeId
  ) {
    return jsonError(403, "FORBIDDEN", "You can only view your own attendance.");
  }

  const summary = getAttendance(employeeId);
  const week = summary.days.filter((day) => day.date >= "2026-03-16" && day.date <= "2026-03-22");
  const onTime =
    summary.presentDays === 0
      ? 0
      : Math.round(
          ((summary.presentDays - summary.lateDays) / Math.max(1, summary.presentDays)) * 100,
        );

  return jsonOk({
    data: summary,
    clock: getClockSession(employeeId),
    requests: requestsFor(auth.user),
    meta: {
      monthLabel: "March 2026",
      timezone: "Asia/Kolkata",
      asOf: "2026-03-18",
      week,
      stats: {
        avgHours: summary.averageHours,
        onTimeArrival: onTime,
        presentDays: summary.presentDays,
        lateDays: summary.lateDays,
      },
      canApprove: isAdminRole(auth.user.role) || Boolean(findEmployee(auth.user.employeeId)),
    },
  });
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    action?: "clock_in" | "clock_out" | "wfh" | "onduty" | "request";
    date?: string;
    kind?: AttendanceRequest["kind"];
    note?: string;
    requestedIn?: string;
    requestedOut?: string;
  } | null;

  try {
    if (body?.action === "request") {
      const created = submitAttendanceRequest({
        employeeId: auth.user.employeeId,
        date: body.date ?? "2026-03-18",
        kind: body.kind ?? "regularization",
        note: body.note ?? "",
        requestedIn: body.requestedIn,
        requestedOut: body.requestedOut,
      });
      return jsonOk({
        data: getAttendance(auth.user.employeeId),
        clock: getClockSession(auth.user.employeeId),
        requests: requestsFor(auth.user),
        request: created,
        message: "Attendance request submitted.",
      });
    }

    const result = clockAction(
      auth.user.employeeId,
      body?.action === "clock_out"
        ? "clock_out"
        : body?.action === "wfh"
          ? "wfh"
          : body?.action === "onduty"
            ? "onduty"
            : "clock_in",
    );
    return jsonOk({
      data: result.summary,
      clock: result.session,
      requests: requestsFor(auth.user),
      message:
        body?.action === "clock_out"
          ? "Clocked out."
          : body?.action === "wfh"
            ? "Marked as work from home."
            : body?.action === "onduty"
              ? "Marked as on duty."
              : "Clocked in.",
    });
  } catch (error) {
    return jsonError(
      400,
      "ATTENDANCE_ACTION_FAILED",
      error instanceof Error ? error.message : "Could not update attendance.",
    );
  }
}

export async function PATCH(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    requestId?: string;
    decision?: "approved" | "rejected";
    comment?: string;
  } | null;

  if (!body?.requestId || !body.decision) {
    return jsonError(400, "INVALID_BODY", "Request id and decision are required.");
  }

  try {
    const updated = decideAttendanceRequest({
      requestId: body.requestId,
      decision: body.decision,
      actor: auth.user,
      comment: body.comment,
    });
    return jsonOk({
      data: getAttendance(auth.user.employeeId),
      clock: getClockSession(auth.user.employeeId),
      requests: requestsFor(auth.user),
      request: updated,
      message: body.decision === "approved" ? "Attendance request approved." : "Attendance request rejected.",
    });
  } catch (error) {
    return jsonError(
      400,
      "ATTENDANCE_DECIDE_FAILED",
      error instanceof Error ? error.message : "Could not update the request.",
    );
  }
}
