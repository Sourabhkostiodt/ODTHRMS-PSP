import { employees, findEmployee } from "@/lib/data";
import { roleIdsOf, scopeGranting } from "@/lib/permissions/engine";
import { canAccessEmployee } from "@/lib/tenant";
import type { AuthUser, LeaveRequest } from "@/lib/types";

/** Roles that hold leave view for the whole company can read the company leave register. */
export function canOverseeCompanyLeave(user: AuthUser) {
  const scope = scopeGranting(roleIdsOf(user), "leave", "view");
  return scope === "organization" || scope === "entity";
}

export function canSeeLeaveRequest(user: AuthUser, employeeId: string) {
  if (employeeId === user.employeeId) return true;
  if (!canAccessEmployee(user, employeeId)) return false;
  if (canOverseeCompanyLeave(user)) return true;
  return canDecideLeave(user, employeeId);
}

/**
 * Approve or reject someone else's pending leave. Allowed for:
 * - the person's direct manager, whatever roles that manager holds
 * - roles with leave.approve, inside the scope of the role that grants it
 * - the leave policy owner (leave.configure), only when the person has no manager
 */
export function canDecideLeave(user: AuthUser, employeeId: string) {
  if (employeeId === user.employeeId) return false;
  if (!canAccessEmployee(user, employeeId)) return false;

  const employee = findEmployee(employeeId);
  const me = findEmployee(user.employeeId);
  if (!employee) return false;
  if (employee.managerId && employee.managerId === user.employeeId) return true;

  const roles = roleIdsOf(user);
  const scope = scopeGranting(roles, "leave", "approve");
  if (scope === "organization" || scope === "entity") return true;
  if (me && (scope === "department" || scope === "team") && employee.department === me.department) return true;
  if (me && scope === "location" && employee.location === me.location) return true;

  const hasManager = Boolean(employee.managerId && findEmployee(employee.managerId));
  return !hasManager && scopeGranting(roles, "leave", "configure") === "organization";
}

/** Whether this person approves leave for anyone, even when nothing is waiting right now. */
export function canApproveAnyLeave(user: AuthUser) {
  return employees.some((employee) => canDecideLeave(user, employee.id));
}

/** Pending requests follow the current manager; closed requests keep whoever decided. */
export function leaveApproverName(request: LeaveRequest) {
  if (request.status !== "pending") return request.approverName;
  const managerId = findEmployee(request.employeeId)?.managerId;
  const manager = managerId ? findEmployee(managerId) : null;
  return manager ? `${manager.firstName} ${manager.lastName}` : "People Operations";
}
