import type { ModuleId, PermissionAction } from "@/lib/permissions/catalog";
import {
  can,
  canManageUsers,
  canOpenLeave,
  canSeeMyTeam,
  canSeeOrgChart,
  canSeePeoplesDirectory,
  canSeeScaffoldModules,
  isSuperAdmin,
  roleIdsOf,
} from "@/lib/permissions/engine";

export {
  canManageUsers,
  canSeeMyTeam,
  canSeeOrgChart,
  canSeePeoplesDirectory,
  canSeeScaffoldModules,
};

/** Map app paths to permission checks used by middleware and pages. */
export function canAccessPath(
  pathname: string,
  user: { role: string; roles?: string[] },
): boolean {
  const roleIds = roleIdsOf(user);

  if (pathname === "/employees" || pathname === "/employees/") {
    return canSeePeoplesDirectory(roleIds);
  }
  if (pathname.startsWith("/employees/")) {
    // Directory list is gated; profile cards from org chart / team stay readable.
    return (
      canSeePeoplesDirectory(roleIds) ||
      canSeeMyTeam(roleIds) ||
      canSeeOrgChart(roleIds)
    );
  }
  if (pathname.startsWith("/org")) return canSeeOrgChart(roleIds);
  if (pathname.startsWith("/team")) return canSeeMyTeam(roleIds);
  if (pathname.startsWith("/users")) return canManageUsers(roleIds);
  if (pathname.startsWith("/companies")) return isSuperAdmin(roleIds);
  if (pathname.startsWith("/platform")) return isSuperAdmin(roleIds);
  if (pathname.startsWith("/m/")) {
    if (!canSeeScaffoldModules(roleIds)) return false;
    const slug = pathname.split("/").filter(Boolean)[1];
    if (!slug) return false;
    return can(roleIds, slug as ModuleId, "view");
  }
  if (pathname.startsWith("/performance")) return can(roleIds, "performance", "view");
  if (pathname.startsWith("/payroll")) return can(roleIds, "payroll", "view");
  if (pathname.startsWith("/attendance")) return can(roleIds, "attendance", "view");
  if (pathname.startsWith("/leave")) return canOpenLeave(roleIds);
  if (pathname.startsWith("/holidays")) return can(roleIds, "leave", "view");
  if (
    pathname.startsWith("/finance") ||
    pathname.startsWith("/documents") ||
    pathname.startsWith("/profile")
  ) {
    return can(roleIds, "workspace", "view") || can(roleIds, "payroll", "view");
  }
  if (pathname.startsWith("/workplace")) return can(roleIds, "workspace", "view") || can(roleIds, "dashboard", "view");
  if (pathname.startsWith("/dashboard")) return can(roleIds, "dashboard", "view");
  if (pathname.startsWith("/settings")) {
    // Display policy is a tenant configure concern (Company Admin / platform SA).
    return can(roleIds, "administration", "configure") || isSuperAdmin(roleIds);
  }
  return true;
}

export function requireModule(
  user: { role: string; roles?: string[] },
  moduleId: ModuleId,
  action: PermissionAction = "view",
): boolean {
  return can(roleIdsOf(user), moduleId, action);
}
