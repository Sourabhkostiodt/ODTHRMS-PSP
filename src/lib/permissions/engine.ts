import {
  ALL_ROLE_DEFINITIONS,
  DATA_SCOPES,
  MODULE_META,
  ROLE_CONFLICTS,
  SIDEBAR_EXTRAS,
  canonicalizeRoles,
  getRoleDefinition,
  type DataScope,
  type ModuleId,
  type ModulePermission,
  type PermissionAction,
  type RoleId,
  type SystemRoleId,
} from "@/lib/permissions/catalog";

const SCOPE_RANK: Record<DataScope, number> = {
  own: 1,
  reporting: 2,
  team: 3,
  department: 4,
  location: 5,
  entity: 6,
  organization: 7,
};

export type EffectiveModuleAccess = {
  actions: Record<PermissionAction, boolean>;
  dataScope: DataScope;
};

export type EffectiveAccess = Partial<Record<ModuleId, EffectiveModuleAccess>>;

function emptyActions(): Record<PermissionAction, boolean> {
  return {
    view: false,
    create: false,
    edit: false,
    delete: false,
    approve: false,
    reject: false,
    export: false,
    import: false,
    configure: false,
  };
}

function mergeModule(
  current: EffectiveModuleAccess | undefined,
  next: ModulePermission,
): EffectiveModuleAccess {
  const actions = emptyActions();
  const scopes: DataScope[] = [];
  if (current) {
    for (const key of Object.keys(actions) as PermissionAction[]) {
      actions[key] = Boolean(current.actions[key]);
    }
    scopes.push(current.dataScope);
  }
  for (const key of Object.keys(actions) as PermissionAction[]) {
    actions[key] = actions[key] || Boolean(next.actions[key]);
  }
  scopes.push(next.dataScope);
  const dataScope = scopes.sort((a, b) => SCOPE_RANK[b] - SCOPE_RANK[a])[0] ?? "own";
  return { actions, dataScope };
}

/** Union permissions across all assigned roles (multi-role support). */
export function resolveAccess(roleIds: RoleId[]): EffectiveAccess {
  const access: EffectiveAccess = {};
  for (const roleId of roleIds) {
    const def = getRoleDefinition(roleId);
    if (!def) continue;
    for (const [moduleId, permission] of Object.entries(def.modules) as [
      ModuleId,
      ModulePermission,
    ][]) {
      access[moduleId] = mergeModule(access[moduleId], permission);
    }
  }
  return access;
}

export function primaryRole(roleIds: RoleId[]): RoleId {
  const ranked = roleIds
    .map((id) => getRoleDefinition(id))
    .filter(Boolean)
    .sort((a, b) => (b!.rank ?? 0) - (a!.rank ?? 0));
  return ranked[0]?.id ?? "employee";
}

export function can(
  roleIds: RoleId[],
  moduleId: ModuleId,
  action: PermissionAction = "view",
): boolean {
  const access = resolveAccess(roleIds);
  return Boolean(access[moduleId]?.actions[action]);
}

export function dataScopeFor(roleIds: RoleId[], moduleId: ModuleId): DataScope {
  return resolveAccess(roleIds)[moduleId]?.dataScope ?? "own";
}

/**
 * Widest scope among the roles that grant this exact action, or null when none does.
 * Keeps a wide view scope from one role from widening an approval granted by another.
 */
export function scopeGranting(
  roleIds: RoleId[],
  moduleId: ModuleId,
  action: PermissionAction,
): DataScope | null {
  let widest: DataScope | null = null;
  for (const roleId of roleIds) {
    const permission = getRoleDefinition(roleId)?.modules[moduleId];
    if (!permission?.actions[action]) continue;
    if (!widest || SCOPE_RANK[permission.dataScope] > SCOPE_RANK[widest]) widest = permission.dataScope;
  }
  return widest;
}

/** Apply for own leave: part of My Workspace self-service, or granted by the leave module. */
export function canApplyLeave(roleIds: RoleId[]): boolean {
  return can(roleIds, "workspace", "create") || can(roleIds, "leave", "create");
}

/** Open the Leave page: own requests for everyone with a workspace, plus every leave role. */
export function canOpenLeave(roleIds: RoleId[]): boolean {
  return can(roleIds, "workspace", "view") || can(roleIds, "leave", "view");
}

function expandLegacy(role: string): RoleId[] {
  if (role === "admin" || role === "hr_admin") return ["hr_head"];
  if (role === "manager") return ["reporting_manager"];
  if (role === "owner") return ["super_admin"];
  return [role as RoleId];
}

export function roleIdsOf(user: { role: string; roles?: string[] }): RoleId[] {
  const list = user.roles?.length ? user.roles : [user.role];
  return canonicalizeRoles(list.flatMap(expandLegacy).filter(Boolean));
}

/** Role pairs in this list that break separation of duties (maker + checker in one person). */
export function findRoleConflicts(roleIds: string[]) {
  const held = new Set(roleIds);
  return ROLE_CONFLICTS.filter((pair) => held.has(pair.a) && held.has(pair.b));
}

/** Legacy helpers mapped onto the permission engine. */
export function isSuperAdmin(roleIds: RoleId[]): boolean {
  return roleIds.includes("super_admin");
}

export function isHrStaff(roleIds: RoleId[]): boolean {
  return roleIds.some((role) =>
    ["super_admin", "company_admin", "hr_head", "hr_manager", "hr_executive"].includes(
      role,
    ),
  );
}

export function isPeopleAdmin(roleIds: RoleId[]): boolean {
  return can(roleIds, "people", "edit") || can(roleIds, "people", "configure");
}

export function isManagerLike(roleIds: RoleId[]): boolean {
  return roleIds.some((role) =>
    ["department_head", "reporting_manager", "team_lead", "hr_manager", "hr_head"].includes(role),
  );
}

/** Broad admin-like access used by existing screens. */
export function hasElevatedAccess(roleIds: RoleId[]): boolean {
  return (
    isSuperAdmin(roleIds) ||
    isHrStaff(roleIds) ||
    can(roleIds, "administration", "view") ||
    can(roleIds, "payroll", "edit")
  );
}

/**
 * Peoples directory (/employees) — HR, people admins, and specialist ops.
 * Plain employees / managers with read-only people access do not get the directory.
 */
export function canSeePeoplesDirectory(roleIds: RoleId[]): boolean {
  if (!can(roleIds, "people", "view")) return false;
  // Platform Super Admin manages tenants + logins, not the company people directory.
  if (isPlatformSuperAdminOnly(roleIds)) return false;
  if (isSuperAdmin(roleIds) || isHrStaff(roleIds)) return true;
  if (
    can(roleIds, "people", "edit") ||
    can(roleIds, "people", "create") ||
    can(roleIds, "people", "configure")
  ) {
    return true;
  }
  const specialist = roleIds.some((role) =>
    [
      "payroll_admin",
      "payroll_approver",
      "recruiter",
      "it_admin",
      "auditor",
      "compliance_officer",
      "company_admin",
    ].includes(role),
  );
  return specialist && scopeWiderOrEqual(dataScopeFor(roleIds, "people"), "organization");
}

/** Org chart — any role with people view (employees included, read-only). */
export function canSeeOrgChart(roleIds: RoleId[]): boolean {
  return can(roleIds, "people", "view");
}

/** Whether the viewer may rearrange / add people on the org chart. */
export function canEditOrgChart(roleIds: RoleId[]): boolean {
  return (
    isSuperAdmin(roleIds) ||
    isHrStaff(roleIds) ||
    isPeopleAdmin(roleIds) ||
    isManagerLike(roleIds)
  );
}

/** My Team — managers and HR operators (not Company Admin / platform SA). */
export function canSeeMyTeam(roleIds: RoleId[]): boolean {
  if (!can(roleIds, "people", "view")) return false;
  if (isPlatformSuperAdminOnly(roleIds)) return false;
  // Company Admin uses Peoples directory for org-wide view, not manager "My Team".
  if (isManagerLike(roleIds)) return true;
  return roleIds.some((role) =>
    ["hr_head", "hr_manager", "hr_executive"].includes(role),
  );
}

/** Open Administration / Users & roles whenever the role has administration.view. */
export function canManageUsers(roleIds: RoleId[]): boolean {
  return can(roleIds, "administration", "view");
}

/** Create / assign roles — edit or configure (HR Head, Company Admin, Super Admin, IT). */
export function canEditUsers(roleIds: RoleId[]): boolean {
  return (
    isSuperAdmin(roleIds) ||
    can(roleIds, "administration", "configure") ||
    can(roleIds, "administration", "edit")
  );
}

/**
 * /m/* work modules — shown only when the role has that module's view.
 * Platform Super Admin keeps a curated system menu instead of company HR screens.
 */
export function canSeeScaffoldModules(roleIds: RoleId[]): boolean {
  if (isPlatformSuperAdminOnly(roleIds)) return false;
  return true;
}

/** Super Admin without a company-ops dual role → platform operator, not day-to-day HR. */
export function isPlatformSuperAdminOnly(roleIds: RoleId[]): boolean {
  if (!isSuperAdmin(roleIds)) return false;
  const ops = roleIds.some((role) =>
    [
      "company_admin",
      "hr_head",
      "hr_manager",
      "hr_executive",
      "payroll_admin",
      "reporting_manager",
      "employee",
    ].includes(role),
  );
  return !ops;
}

export type NavItem = {
  id: string;
  label: string;
  href: string;
  module: ModuleId;
  match?: string[];
  group: string;
  comingSoon?: boolean;
};

/** Lean sidebar for platform Super Admin — tenants, identity, services, billing. */
const SUPER_ADMIN_PLATFORM_NAV: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    module: "dashboard",
    group: "Core",
  },
  {
    // Own leave, and approvals for direct reports.
    id: "leave",
    label: "Leave",
    href: "/leave",
    module: "workspace",
    group: "Core",
  },
  {
    id: "companies",
    label: "Companies",
    href: "/companies",
    module: "administration",
    match: ["/companies"],
    group: "Tenants",
  },
  {
    id: "administration",
    label: "Users & roles",
    href: "/users",
    module: "administration",
    match: ["/users"],
    group: "Tenants",
  },
  {
    id: "platform-services",
    label: "Services",
    href: "/platform/services",
    module: "administration",
    match: ["/platform/services"],
    group: "Platform",
  },
  {
    id: "platform-billing",
    label: "Billing",
    href: "/platform/billing",
    module: "administration",
    match: ["/platform/billing"],
    group: "Platform",
  },
  {
    id: "platform-audit",
    label: "Audit log",
    href: "/platform/audit",
    module: "audit",
    match: ["/platform/audit"],
    group: "Platform",
  },
  {
    id: "platform-settings",
    label: "System settings",
    href: "/platform/settings",
    module: "administration",
    match: ["/platform/settings"],
    group: "Platform",
  },
];

const LIVE_HREFS = new Set([
  "/dashboard",
  "/attendance",
  "/leave",
  "/finance",
  "/payroll",
  "/profile",
  "/team",
  "/performance",
  "/documents",
  "/employees",
  "/users",
  "/org",
  "/holidays",
  "/workplace",
  "/companies",
  "/platform/services",
  "/platform/billing",
  "/platform/audit",
  "/platform/settings",
  "/m/recruitment",
  "/m/onboarding",
  "/m/expenses",
  "/m/learning",
  "/m/assets",
  "/m/helpdesk",
  "/m/reports",
  "/m/compliance",
  "/m/workflows",
  "/m/audit",
]);

export function navItemsFor(roleIds: RoleId[]): NavItem[] {
  // Platform Super Admin: no Leave/Payroll/Recruitment clutter — only system control.
  if (isPlatformSuperAdminOnly(roleIds)) {
    return [...SUPER_ADMIN_PLATFORM_NAV];
  }

  const access = resolveAccess(roleIds);
  const items: NavItem[] = [];
  const showScaffolds = canSeeScaffoldModules(roleIds);

  for (const [moduleId, meta] of Object.entries(MODULE_META) as [
    ModuleId,
    (typeof MODULE_META)[ModuleId],
  ][]) {
    const visible = moduleId === "leave" ? canOpenLeave(roleIds) : access[moduleId]?.actions.view;
    if (!visible) continue;
    // Covered by Attendance / Documents / Finances extras — avoid duplicate links.
    if (moduleId === "workspace" || moduleId === "engagement") continue;
    // Peoples only for department+ people scope (not reporting-only managers).
    if (moduleId === "people" && !canSeePeoplesDirectory(roleIds)) continue;

    const isScaffold = meta.href.startsWith("/m/") || !LIVE_HREFS.has(meta.href);
    if (isScaffold && !showScaffolds) continue;

    items.push({
      id: moduleId,
      label: meta.label,
      href: meta.href,
      module: moduleId,
      group: meta.group,
      comingSoon: false,
    });
  }

  if (isSuperAdmin(roleIds)) {
    items.push({
      id: "companies",
      label: "Companies",
      href: "/companies",
      module: "administration",
      match: ["/companies"],
      group: "System",
    });
  }

  for (const extra of SIDEBAR_EXTRAS) {
    if (!access[extra.module]?.actions.view) continue;
    if (extra.id === "team" && !canSeeMyTeam(roleIds)) continue;
    if (extra.id === "org" && !canSeeOrgChart(roleIds)) continue;
    items.push({
      id: extra.id,
      label: extra.label,
      href: extra.href,
      module: extra.module,
      match: extra.match,
      group: MODULE_META[extra.module].group,
    });
  }

  // Deduplicate by href keeping first (module primary)
  const seen = new Set<string>();
  const deduped = items.filter((item) => {
    if (seen.has(item.href)) return false;
    seen.add(item.href);
    return true;
  });

  // Dashboard is always the first sidebar item for every role.
  const dashboardIndex = deduped.findIndex((item) => item.id === "dashboard");
  if (dashboardIndex > 0) {
    const [dashboard] = deduped.splice(dashboardIndex, 1);
    deduped.unshift(dashboard);
  }

  // Companies sits directly under Dashboard for Super Admin.
  const companiesIndex = deduped.findIndex((item) => item.id === "companies");
  if (companiesIndex > 1) {
    const [companies] = deduped.splice(companiesIndex, 1);
    deduped.splice(1, 0, companies);
  }

  return deduped;
}

export function listAssignableRoles() {
  return ALL_ROLE_DEFINITIONS.map((role) => ({
    id: role.id,
    label: role.label,
    blurb: role.blurb,
    category: role.category,
    rank: role.rank,
  })).sort((a, b) => b.rank - a.rank || a.label.localeCompare(b.label));
}

export function scopeWiderOrEqual(a: DataScope, b: DataScope) {
  return SCOPE_RANK[a] >= SCOPE_RANK[b];
}

export function isValidRoleId(id: string): id is RoleId {
  return ALL_ROLE_DEFINITIONS.some((role) => role.id === id);
}

export const SYSTEM_ROLE_IDS = ALL_ROLE_DEFINITIONS.filter((r) => r.category === "system").map(
  (r) => r.id,
) as SystemRoleId[];

export { DATA_SCOPES, MODULE_META };
