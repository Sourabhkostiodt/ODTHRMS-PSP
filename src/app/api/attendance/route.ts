import { isAdminRole, userCan } from "@/lib/roles";
import {
  attendanceRequests,
  clockAction,
  decideAttendanceRequest,
  findEmployee,
  getAttendance,
  getClockSession,
  submitAttendanceRequest,
} from "@/lib/data";
import { jsonError, jsonOk, requireUser, requireWritableUser, simulateLatency } from "@/lib/api";
import { rebuildPayslips } from "@/lib/payroll";
import { canAccessEmployee, viewerCompanyId } from "@/lib/tenant";
import { attendancePolicyFor, latestClockEvidence } from "@/lib/workplace";
import { asOfDate, monthLabel, weekContaining } from "@/lib/clock";
import type { AttendanceRequest, AuthUser } from "@/lib/types";

function requestsFor(user: AuthUser) {
  return attendanceRequests.filter((item) => {
    if (!canAccessEmployee(user, item.employeeId)) return false;
    if (isAdminRole(user.role, user.roles)) return true;
    if (item.employeeId === user.employeeId) return true;
    return findEmployee(item.employeeId)?.managerId === user.employeeId;
  });
}

/** Same shape for load, clock actions, requests, and approvals. The page reads meta.asOf. */
function attendancePayload(user: AuthUser, employeeId = user.employeeId) {
  const summary = getAttendance(employeeId);
  const today = asOfDate();
  const weekRange = weekContaining(today);
  const weekMonths = [...new Set([weekRange.start.slice(0, 7), weekRange.end.slice(0, 7)])];
  const week = weekMonths
    .flatMap((month) => getAttendance(employeeId, month).days)
    .filter((day) => day.date >= weekRange.start && day.date <= weekRange.end)
    .sort((a, b) => a.date.localeCompare(b.date));
  const onTime =
    summary.presentDays === 0
      ? 0
      : Math.round(
          ((summary.presentDays - summary.lateDays) / Math.max(1, summary.presentDays)) * 100,
        );
  return {
    data: summary,
    clock: getClockSession(employeeId),
    requests: requestsFor(user),
    meta: {
      monthLabel: monthLabel(summary.month),
      timezone: "Asia/Kolkata",
      asOf: today,
      week,
      stats: {
        avgHours: summary.averageHours,
        onTimeArrival: onTime,
        presentDays: summary.presentDays,
        lateDays: summary.lateDays,
      },
      canApprove:
        userCan(user, "attendance", "approve") ||
        isAdminRole(user.role, user.roles) ||
        attendanceRequests.some(
          (item) =>
            item.employeeId !== user.employeeId &&
            findEmployee(item.employeeId)?.managerId === user.employeeId,
        ),
      viewerEmployeeId: user.employeeId,
      policy: attendancePolicyFor(viewerCompanyId(user)),
      evidence: latestClockEvidence(employeeId),
    },
  };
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
    !isAdminRole(auth.user.role, auth.user.roles) &&
    findEmployee(employeeId)?.managerId !== auth.user.employeeId
  ) {
    return jsonError(403, "FORBIDDEN", "You can only view your own attendance.");
  }

  return jsonOk(attendancePayload(auth.user, employeeId));
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireWritableUser();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    action?: "clock_in" | "clock_out" | "wfh" | "onduty" | "request";
    date?: string;
    kind?: AttendanceRequest["kind"];
    note?: string;
    requestedIn?: string;
    requestedOut?: string;
    latitude?: number;
    longitude?: number;
    selfie?: string;
  } | null;

  try {
    if (body?.action === "request") {
      const created = submitAttendanceRequest({
        employeeId: auth.user.employeeId,
        date: body.date ?? asOfDate(),
        kind: body.kind ?? "regularization",
        note: body.note ?? "",
        requestedIn: body.requestedIn,
        requestedOut: body.requestedOut,
      });
      return jsonOk({
        ...attendancePayload(auth.user),
        request: created,
        message: "Attendance request submitted.",
      });
    }

    await clockAction(
      auth.user.employeeId,
      body?.action === "clock_out"
        ? "clock_out"
        : body?.action === "wfh"
          ? "wfh"
          : body?.action === "onduty"
            ? "onduty"
            : "clock_in",
      { latitude: body?.latitude, longitude: body?.longitude, selfie: body?.selfie },
    );
    rebuildPayslips();
    return jsonOk({
      ...attendancePayload(auth.user),
      message:
        body?.action === "clock_out"
          ? "Clocked out."
          : body?.action === "wfh"
            ? "Clocked in from home."
            : body?.action === "onduty"
              ? "Clocked in on duty."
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
  const auth = await requireWritableUser();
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
    rebuildPayslips();
    return jsonOk({
      ...attendancePayload(auth.user),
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
