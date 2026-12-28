import { findEmployee } from "@/lib/data";
import { can, dataScopeFor, isHrStaff, roleIdsOf } from "@/lib/permissions/engine";
import { isAdminRole } from "@/lib/roles";
import { canAccessEmployee } from "@/lib/tenant";
import type { AuthUser } from "@/lib/types";

/** HR, leave admin, and elevated roles can see the company leave register. */
export function canOverseeCompanyLeave(user: AuthUser) {
  const roles = roleIdsOf(user);
  if (isAdminRole(user.role, user.roles) || isHrStaff(roles)) return true;
  if (!can(roles, "leave", "view") && !can(roles, "leave", "approve")) return false;
  const scope = dataScopeFor(roles, "leave");
  return scope === "organization" || scope === "entity";
}

export function canSeeLeaveRequest(user: AuthUser, employeeId: string) {
  if (employeeId === user.employeeId) return true;
  if (!canAccessEmployee(user, employeeId)) return false;
  if (canOverseeCompanyLeave(user)) return true;
  return canDecideLeave(user, employeeId);
}

/** Approve or reject someone else's pending leave. */
export function canDecideLeave(user: AuthUser, employeeId: string) {
  if (employeeId === user.employeeId) return false;
  if (!canAccessEmployee(user, employeeId)) return false;

  const roles = roleIdsOf(user);
  const employee = findEmployee(employeeId);
  const me = findEmployee(user.employeeId);

  if (employee?.managerId === user.employeeId) return true;
  if (isAdminRole(user.role, user.roles) && can(roles, "leave", "view")) return true;
  if (!can(roles, "leave", "approve")) return false;

  const scope = dataScopeFor(roles, "leave");
  if (scope === "organization" || scope === "entity") return true;
  if (!employee || !me) return false;
  if (scope === "department") return employee.department === me.department;
  if (scope === "location") return employee.location === me.location;
  if (scope === "reporting" || scope === "team") {
    return employee.managerId === user.employeeId || (scope === "team" && employee.department === me.department);
  }
  return false;
}
