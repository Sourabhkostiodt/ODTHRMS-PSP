import { getRoleDefinition, type RoleId } from "@/lib/permissions/catalog";
import {
  can,
  hasElevatedAccess,
  isSuperAdmin,
  listAssignableRoles,
  navItemsFor,
  primaryRole,
  roleIdsOf,
} from "@/lib/permissions/engine";
import { canAccessPath } from "@/lib/permissions/routes";
import type { AuthUser, UserRole } from "@/lib/types";

/** Landing page for every role the person holds. The highest role is tried first, then any page they can open. */
export function homePathForUser(user: { role: string; roles?: string[] }): string {
  const roles = roleIdsOf(user);
  const ranked = [...roles].sort(
    (a, b) => (getRoleDefinition(b)?.rank ?? 0) - (getRoleDefinition(a)?.rank ?? 0),
  );
  for (const role of ranked) {
    const path = homePathForRole(role);
    if (canAccessPath(path, user)) return path;
  }
  for (const path of ["/dashboard", "/performance/kras", "/attendance", "/leave", "/documents", "/profile"]) {
    if (canAccessPath(path, user)) return path;
  }
  return "/profile";
}

export function homePathForRole(role: UserRole | string): string {
  if (role === "super_admin") return "/companies";
  if (role === "company_admin") return "/users";
  if (
    role === "hr_head" ||
    role === "hr_manager" ||
    role === "hr_executive" ||
    role === "admin" ||
    role === "recruiter"
  ) {
    return "/dashboard";
  }
  if (
    role === "reporting_manager" ||
    role === "department_head" ||
    role === "team_lead" ||
    role === "manager"
  ) {
    return "/team";
  }
  if (role === "payroll_admin" || role === "payroll_approver" || role === "finance_manager") {
    return "/payroll";
  }
  if (role === "it_admin" || role === "auditor" || role === "compliance_officer") {
    return "/dashboard";
  }
  return "/attendance";
}

export function roleLabel(role: UserRole | string): string {
  return getRoleDefinition(role as RoleId)?.label ?? String(role).replace(/_/g, " ");
}

export function roleBlurb(role: UserRole | string): string {
  return (
    getRoleDefinition(role as RoleId)?.blurb ??
    "Role-based access to OrangeHRM modules."
  );
}

/** HR / company / super admin style elevated access. */
export function isAdminRole(role: UserRole | string, roles?: UserRole[]): boolean {
  const ids = roles?.length ? roles : [role];
  return hasElevatedAccess(ids as RoleId[]);
}

export function isOwnerRole(role: UserRole | string, roles?: UserRole[]): boolean {
  return isSuperAdminRole(role, roles);
}

export function isSuperAdminRole(role: UserRole | string, roles?: UserRole[]): boolean {
  const ids = (roles?.length ? roles : [role]) as RoleId[];
  return isSuperAdmin(ids);
}

export function navAllowed(href: string, role: UserRole | string, roles?: UserRole[]): boolean {
  const ids = (roles?.length ? roles : [role]) as RoleId[];
  return navItemsFor(ids).some(
    (item) => item.href === href || item.match?.some((m) => href === m || href.startsWith(`${m}/`)),
  );
}

export function userCan(
  user: Pick<AuthUser, "role" | "roles">,
  moduleId: Parameters<typeof can>[1],
  action: Parameters<typeof can>[2] = "view",
) {
  return can(roleIdsOf(user), moduleId, action);
}

export function normalizeUserRoles(input: {
  role?: string;
  roles?: string[];
}): { role: UserRole; roles: UserRole[] } {
  const roles = (input.roles?.length ? input.roles : input.role ? [input.role] : ["employee"]) as UserRole[];
  const unique = roleIdsOf({ role: roles[0] ?? "employee", roles }) as UserRole[];
  return {
    roles: unique.length ? unique : (["employee"] as UserRole[]),
    role: primaryRole((unique.length ? unique : ["employee"]) as RoleId[]) as UserRole,
  };
}

export const ASSIGNABLE_ROLES = listAssignableRoles().map((role) => role.id as UserRole);

export { listAssignableRoles, navItemsFor, primaryRole, roleIdsOf };
