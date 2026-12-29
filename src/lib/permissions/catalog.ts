/** Predefined HRMS roles, modules, and permission matrix (Keka + greytHR + Zoho People style). */

export const PERMISSION_ACTIONS = [
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "reject",
  "export",
  "import",
  "configure",
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export const DATA_SCOPES = [
  "own",
  "reporting",
  "team",
  "department",
  "location",
  "entity",
  "organization",
] as const;

export type DataScope = (typeof DATA_SCOPES)[number];

export type ModuleId =
  | "dashboard"
  | "workspace"
  | "people"
  | "recruitment"
  | "onboarding"
  | "attendance"
  | "leave"
  | "payroll"
  | "expenses"
  | "performance"
  | "learning"
  | "assets"
  | "helpdesk"
  | "engagement"
  | "reports"
  | "compliance"
  | "workflows"
  | "administration"
  | "audit";

export type SystemRoleId =
  | "super_admin"
  | "company_admin"
  | "hr_head"
  | "hr_manager"
  | "hr_executive"
  | "recruiter"
  | "payroll_admin"
  | "payroll_approver"
  | "finance_manager"
  | "department_head"
  | "reporting_manager"
  | "team_lead"
  | "employee"
  | "it_admin"
  | "compliance_officer"
  | "auditor";

export type CustomRoleTemplateId =
  | "attendance_admin"
  | "leave_admin"
  | "expense_approver"
  | "performance_manager"
  | "recruitment_coordinator"
  | "branch_hr"
  | "hr_business_partner"
  | "compensation_specialist"
  | "helpdesk_admin";

export type RoleId = SystemRoleId | CustomRoleTemplateId | (string & {});

export type ModulePermission = {
  actions: Partial<Record<PermissionAction, boolean>>;
  dataScope: DataScope;
};

export type RoleDefinition = {
  id: RoleId;
  label: string;
  blurb: string;
  category: "system" | "custom";
  /** Highest privilege among assigned roles is used for primary badge. */
  rank: number;
  modules: Partial<Record<ModuleId, ModulePermission>>;
};

const ALL: PermissionAction[] = [
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "reject",
  "export",
  "import",
  "configure",
];

function allow(
  actions: PermissionAction[],
  dataScope: DataScope,
): ModulePermission {
  const map: Partial<Record<PermissionAction, boolean>> = {};
  for (const action of ALL) map[action] = actions.includes(action);
  return { actions: map, dataScope };
}

function viewOnly(dataScope: DataScope): ModulePermission {
  return allow(["view"], dataScope);
}

function full(dataScope: DataScope): ModulePermission {
  return allow(ALL, dataScope);
}

function ops(dataScope: DataScope): ModulePermission {
  return allow(["view", "create", "edit", "export", "import"], dataScope);
}

function approveTeam(dataScope: DataScope = "reporting"): ModulePermission {
  return allow(["view", "approve", "reject"], dataScope);
}

export const MODULE_META: Record<
  ModuleId,
  { label: string; description: string; href: string; group: string }
> = {
  dashboard: {
    label: "Dashboard",
    description: "Home, analytics, pending actions",
    href: "/dashboard",
    group: "Core",
  },
  workspace: {
    label: "My Workspace",
    description: "Profile, leave, attendance, payslips",
    href: "/attendance",
    group: "Core",
  },
  people: {
    label: "Peoples",
    description: "Directory, org chart, employee records",
    href: "/employees",
    group: "HR",
  },
  recruitment: {
    label: "Recruitment",
    description: "Jobs, candidates, interviews, offers",
    href: "/m/recruitment",
    group: "HR",
  },
  onboarding: {
    label: "Onboarding",
    description: "Joining tasks, documents, verification",
    href: "/m/onboarding",
    group: "HR",
  },
  attendance: {
    label: "Time & Attendance",
    description: "Punch-in, shifts, overtime",
    href: "/attendance",
    group: "Time",
  },
  leave: {
    label: "Leave Management",
    description: "Requests, balances, policies",
    href: "/leave",
    group: "Time",
  },
  payroll: {
    label: "Payroll",
    description: "Salary structures, runs, deductions",
    href: "/payroll",
    group: "Finance",
  },
  expenses: {
    label: "Expenses & Claims",
    description: "Reimbursements, travel, approvals",
    href: "/m/expenses",
    group: "Finance",
  },
  performance: {
    label: "Performance",
    description: "Goals, reviews, feedback, PIP",
    href: "/performance",
    group: "Talent",
  },
  learning: {
    label: "Learning & Development",
    description: "Courses, training, certifications",
    href: "/m/learning",
    group: "Talent",
  },
  assets: {
    label: "Assets",
    description: "Laptops, ID cards, equipment",
    href: "/m/assets",
    group: "Ops",
  },
  helpdesk: {
    label: "Helpdesk",
    description: "Employee queries, HR tickets",
    href: "/m/helpdesk",
    group: "Ops",
  },
  engagement: {
    label: "Engagement",
    description: "Surveys, announcements, recognition",
    href: "/dashboard",
    group: "Ops",
  },
  reports: {
    label: "Reports & Analytics",
    description: "HR, payroll, attendance reports",
    href: "/m/reports",
    group: "Insights",
  },
  compliance: {
    label: "Compliance",
    description: "PF, ESI, PT, TDS, statutory records",
    href: "/m/compliance",
    group: "Insights",
  },
  workflows: {
    label: "Workflows",
    description: "Approval flows, automation",
    href: "/m/workflows",
    group: "System",
  },
  administration: {
    label: "Administration",
    description: "Users, roles, permissions, policies",
    href: "/users",
    group: "System",
  },
  audit: {
    label: "Audit Logs",
    description: "Login, data changes, approval history",
    href: "/m/audit",
    group: "System",
  },
};

/** Extra sidebar destinations that sit inside modules. */
export const SIDEBAR_EXTRAS: {
  id: string;
  label: string;
  href: string;
  module: ModuleId;
  match?: string[];
}[] = [
  { id: "team", label: "My Team", href: "/team", module: "people", match: ["/team"] },
  { id: "org", label: "Org chart", href: "/org", module: "people", match: ["/org"] },
  { id: "documents", label: "Documents", href: "/documents", module: "workspace", match: ["/documents"] },
  { id: "finance-self", label: "My Finances", href: "/finance", module: "workspace", match: ["/finance"] },
  { id: "holidays", label: "Holidays", href: "/holidays", module: "leave", match: ["/holidays"] },
  { id: "workplace-plus", label: "Workplace", href: "/workplace", module: "workspace", match: ["/workplace"] },
];

export const SYSTEM_ROLES: RoleDefinition[] = [
  {
    id: "super_admin",
    label: "Super Admin",
    blurb: "Platform control — companies, users, and system configuration.",
    category: "system",
    rank: 100,
    // Platform operator: full system modules; day-to-day HR stays with Company Admin / HR.
    modules: {
      dashboard: full("organization"),
      workspace: ops("own"),
      people: allow(["view", "export"], "organization"),
      administration: full("organization"),
      audit: full("organization"),
      reports: allow(["view", "export"], "organization"),
      compliance: allow(["view", "export"], "organization"),
      workflows: allow(["view", "configure"], "organization"),
    },
  },
  {
    id: "company_admin",
    label: "Company Admin",
    blurb: "Tenant admin — users, policies, workflows, and org oversight. Day-to-day HR ops stay with HR Head.",
    category: "system",
    rank: 95,
    modules: {
      // Org control + oversight (not the full HR operating suite).
      dashboard: full("organization"),
      workspace: ops("own"),
      people: full("organization"),
      attendance: allow(["view", "export", "configure"], "organization"),
      leave: allow(["view", "export", "configure"], "organization"),
      payroll: viewOnly("organization"),
      assets: viewOnly("organization"),
      reports: allow(["view", "export"], "organization"),
      compliance: allow(["view", "export", "configure"], "organization"),
      workflows: allow(["view", "configure"], "organization"),
      administration: allow(["view", "create", "edit", "configure"], "organization"),
      audit: allow(["view", "export"], "organization"),
      // Intentionally no recruitment / onboarding / performance / learning /
      // helpdesk / expenses / engagement — those belong to HR leadership.
    },
  },
  {
    id: "hr_head",
    label: "HR Head",
    blurb: "HR leadership — people, hiring, leave, performance, and employee services across the company.",
    category: "system",
    rank: 90,
    modules: {
      // HR operating suite (not tenant system admin / workflow configure).
      dashboard: full("organization"),
      workspace: ops("own"),
      people: full("organization"),
      recruitment: full("organization"),
      onboarding: full("organization"),
      attendance: ops("organization"),
      leave: full("organization"),
      payroll: viewOnly("organization"),
      expenses: ops("organization"),
      performance: full("organization"),
      learning: ops("organization"),
      helpdesk: full("organization"),
      engagement: ops("organization"),
      reports: allow(["view", "export"], "organization"),
      compliance: viewOnly("organization"),
      // Can open Users to support HR accounts, but cannot configure RBAC policy.
      administration: allow(["view", "create", "edit"], "organization"),
      // No workflows configure, assets inventory admin, or audit export suite.
    },
  },
  {
    id: "hr_manager",
    label: "HR Manager",
    blurb: "HR operations and employee lifecycle.",
    category: "system",
    rank: 85,
    modules: {
      dashboard: ops("organization"),
      workspace: ops("own"),
      people: ops("organization"),
      recruitment: ops("organization"),
      onboarding: ops("organization"),
      attendance: ops("organization"),
      leave: allow(["view", "create", "edit", "approve", "reject", "export"], "organization"),
      expenses: approveTeam("organization"),
      performance: ops("organization"),
      learning: viewOnly("organization"),
      assets: viewOnly("organization"),
      helpdesk: ops("organization"),
      engagement: ops("organization"),
      reports: allow(["view", "export"], "organization"),
      compliance: viewOnly("organization"),
    },
  },
  {
    id: "hr_executive",
    label: "HR Executive",
    blurb: "Employee records, documents, and HR requests.",
    category: "system",
    rank: 80,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: ops("own"),
      people: ops("organization"),
      onboarding: ops("organization"),
      attendance: ops("organization"),
      leave: ops("organization"),
      helpdesk: ops("organization"),
      assets: viewOnly("organization"),
      reports: viewOnly("organization"),
    },
  },
  {
    id: "recruiter",
    label: "Recruiter",
    blurb: "Hiring and candidate management.",
    category: "system",
    rank: 75,
    modules: {
      dashboard: viewOnly("own"),
      workspace: ops("own"),
      people: viewOnly("organization"),
      recruitment: full("organization"),
      onboarding: ops("organization"),
      reports: viewOnly("organization"),
    },
  },
  {
    id: "payroll_admin",
    label: "Payroll Admin",
    blurb: "Payroll preparation and processing (maker).",
    category: "system",
    rank: 88,
    modules: {
      dashboard: ops("organization"),
      workspace: ops("own"),
      people: viewOnly("organization"),
      attendance: viewOnly("organization"),
      leave: viewOnly("organization"),
      payroll: full("organization"),
      compliance: ops("organization"),
      reports: allow(["view", "export"], "organization"),
      audit: viewOnly("organization"),
    },
  },
  {
    id: "payroll_approver",
    label: "Payroll Approver",
    blurb: "Payroll validation and approval (checker).",
    category: "system",
    rank: 87,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: ops("own"),
      people: viewOnly("organization"),
      payroll: allow(["view", "approve", "reject", "export"], "organization"),
      compliance: viewOnly("organization"),
      reports: allow(["view", "export"], "organization"),
      audit: viewOnly("organization"),
    },
  },
  {
    id: "finance_manager",
    label: "Finance Manager",
    blurb: "Payroll financial review and payment authorization.",
    category: "system",
    rank: 86,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: ops("own"),
      people: viewOnly("organization"),
      attendance: allow(["view", "create"], "own"),
      leave: allow(["view", "create"], "own"),
      payroll: allow(["view", "approve", "export"], "organization"),
      expenses: allow(["view", "approve", "reject", "export"], "organization"),
      assets: viewOnly("organization"),
      reports: allow(["view", "export"], "organization"),
      compliance: viewOnly("organization"),
      audit: viewOnly("organization"),
    },
  },
  {
    id: "department_head",
    label: "Department Head",
    blurb: "Department-level management and approvals.",
    category: "system",
    rank: 70,
    modules: {
      dashboard: viewOnly("department"),
      workspace: ops("own"),
      people: viewOnly("department"),
      recruitment: allow(["view", "create"], "department"),
      attendance: approveTeam("department"),
      leave: approveTeam("department"),
      expenses: approveTeam("department"),
      performance: ops("department"),
      reports: allow(["view", "export"], "department"),
    },
  },
  {
    id: "reporting_manager",
    label: "Reporting Manager",
    blurb: "Direct team management and approvals.",
    category: "system",
    rank: 65,
    modules: {
      dashboard: viewOnly("reporting"),
      workspace: ops("own"),
      people: viewOnly("reporting"),
      attendance: approveTeam("reporting"),
      leave: approveTeam("reporting"),
      expenses: approveTeam("reporting"),
      performance: ops("reporting"),
      reports: viewOnly("reporting"),
    },
  },
  {
    id: "team_lead",
    label: "Team Lead",
    blurb: "Assigned team operations and light approvals.",
    category: "system",
    rank: 60,
    modules: {
      dashboard: viewOnly("team"),
      workspace: ops("own"),
      people: viewOnly("team"),
      attendance: approveTeam("team"),
      leave: approveTeam("team"),
      performance: viewOnly("team"),
    },
  },
  {
    id: "employee",
    label: "Employee",
    blurb: "Personal employee self-service (ESS).",
    category: "system",
    rank: 10,
    modules: {
      dashboard: viewOnly("own"),
      workspace: allow(["view", "create", "edit"], "own"),
      /** Read-only org awareness — team, managers, and leaders. */
      people: viewOnly("organization"),
      attendance: allow(["view", "create"], "own"),
      leave: allow(["view", "create"], "own"),
      payroll: viewOnly("own"),
      performance: allow(["view", "edit"], "own"),
      onboarding: allow(["view", "edit"], "own"),
      expenses: allow(["view", "create"], "own"),
      learning: allow(["view", "edit"], "own"),
      assets: allow(["view", "edit"], "own"),
      helpdesk: allow(["view", "create"], "own"),
    },
  },
  {
    id: "it_admin",
    label: "IT Admin",
    blurb: "Assets, devices, and access management.",
    category: "system",
    rank: 72,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: ops("own"),
      people: viewOnly("organization"),
      assets: full("organization"),
      administration: allow(["view", "edit"], "organization"),
      audit: viewOnly("organization"),
    },
  },
  {
    id: "compliance_officer",
    label: "Compliance Officer",
    blurb: "Statutory and compliance monitoring.",
    category: "system",
    rank: 78,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: ops("own"),
      people: viewOnly("organization"),
      payroll: viewOnly("organization"),
      compliance: full("organization"),
      reports: allow(["view", "export"], "organization"),
      audit: allow(["view", "export"], "organization"),
    },
  },
  {
    id: "auditor",
    label: "Auditor",
    blurb: "Read-only audit and compliance access.",
    category: "system",
    rank: 50,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: viewOnly("own"),
      people: viewOnly("organization"),
      payroll: viewOnly("organization"),
      compliance: viewOnly("organization"),
      reports: allow(["view", "export"], "organization"),
      audit: allow(["view", "export"], "organization"),
      administration: viewOnly("organization"),
    },
  },
];

export const CUSTOM_ROLE_TEMPLATES: RoleDefinition[] = [
  {
    id: "attendance_admin",
    label: "Attendance Administrator",
    blurb: "Configure and correct organization attendance.",
    category: "custom",
    rank: 55,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: ops("own"),
      attendance: full("organization"),
      reports: allow(["view", "export"], "organization"),
    },
  },
  {
    id: "leave_admin",
    label: "Leave Administrator",
    blurb: "Leave policies and organization leave administration.",
    category: "custom",
    rank: 55,
    modules: {
      dashboard: viewOnly("organization"),
      workspace: ops("own"),
      leave: full("organization"),
      reports: allow(["view", "export"], "organization"),
    },
  },
  {
    id: "expense_approver",
    label: "Expense Approver",
    blurb: "Approve reimbursements within assigned scope.",
    category: "custom",
    rank: 45,
    modules: {
      workspace: ops("own"),
      expenses: approveTeam("department"),
    },
  },
  {
    id: "performance_manager",
    label: "Performance Manager",
    blurb: "Goals, reviews, and performance cycles.",
    category: "custom",
    rank: 55,
    modules: {
      workspace: ops("own"),
      performance: full("organization"),
      reports: viewOnly("organization"),
    },
  },
  {
    id: "recruitment_coordinator",
    label: "Recruitment Coordinator",
    blurb: "Coordinate interviews and offers.",
    category: "custom",
    rank: 48,
    modules: {
      workspace: ops("own"),
      recruitment: ops("organization"),
      onboarding: viewOnly("organization"),
    },
  },
  {
    id: "branch_hr",
    label: "Branch HR",
    blurb: "Location-scoped HR operations.",
    category: "custom",
    rank: 58,
    modules: {
      dashboard: viewOnly("location"),
      workspace: ops("own"),
      people: ops("location"),
      onboarding: ops("location"),
      attendance: ops("location"),
      leave: approveTeam("location"),
      helpdesk: ops("location"),
    },
  },
  {
    id: "hr_business_partner",
    label: "HR Business Partner",
    blurb: "Department partner for people decisions.",
    category: "custom",
    rank: 62,
    modules: {
      dashboard: viewOnly("department"),
      people: ops("department"),
      performance: ops("department"),
      leave: approveTeam("department"),
      reports: allow(["view", "export"], "department"),
    },
  },
  {
    id: "compensation_specialist",
    label: "Compensation Specialist",
    blurb: "Salary structures and revision workflows.",
    category: "custom",
    rank: 68,
    modules: {
      workspace: ops("own"),
      people: viewOnly("organization"),
      payroll: ops("organization"),
      reports: allow(["view", "export"], "organization"),
    },
  },
  {
    id: "helpdesk_admin",
    label: "Helpdesk Administrator",
    blurb: "Route and resolve employee HR tickets.",
    category: "custom",
    rank: 42,
    modules: {
      workspace: ops("own"),
      helpdesk: full("organization"),
    },
  },
];

export const ALL_ROLE_DEFINITIONS: RoleDefinition[] = [
  ...SYSTEM_ROLES,
  ...CUSTOM_ROLE_TEMPLATES,
];

export function getRoleDefinition(id: RoleId): RoleDefinition | undefined {
  return ALL_ROLE_DEFINITIONS.find((role) => role.id === id);
}

/**
 * Separation of duties: one person must not hold both sides of a maker-checker pair.
 * Everything else can be combined freely (for example Payroll Admin + Employee).
 */
export type RoleConflict = { a: RoleId; b: RoleId; reason: string };

export const ROLE_CONFLICTS: RoleConflict[] = [
  { a: "payroll_admin", b: "payroll_approver", reason: "prepares and approves payroll" },
  { a: "payroll_admin", b: "finance_manager", reason: "prepares and approves payroll" },
  { a: "compensation_specialist", b: "payroll_approver", reason: "proposes and approves salaries" },
  { a: "compensation_specialist", b: "finance_manager", reason: "proposes and approves salaries" },
];
