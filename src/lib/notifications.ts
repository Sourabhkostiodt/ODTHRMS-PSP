import { asOfDate, monthLabel, shiftMonth, shortMonthLabel } from "@/lib/clock";
import {
  attendanceRequests,
  holidays,
  leaveRequests,
} from "@/lib/data";
import { DEFAULT_COMPANY_ID } from "@/lib/companies";
import {
  can,
  isHrStaff,
  isManagerLike,
  isPlatformSuperAdminOnly,
  roleIdsOf,
} from "@/lib/permissions/engine";
import { canAccessEmployee } from "@/lib/tenant";
import type { AuthUser } from "@/lib/types";

export type NotificationKind =
  | "leave_approval"
  | "leave_decision"
  | "leave_upcoming"
  | "on_leave"
  | "attendance"
  | "payroll"
  | "ticket"
  | "system";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  /** When set, only this auth user id sees it. */
  audienceUserId?: string;
  /** When set, any of these roles can see it. */
  audienceRoles?: string[];
  /** Tenant scope — platform items use "*". */
  companyId: string;
  unread: boolean;
};

const readIdsByUser = new Map<string, Set<string>>();

export function snapshotNotificationReads() {
  return [...readIdsByUser.entries()].map(([userId, ids]) => [userId, [...ids]] as const);
}

export function restoreNotificationReads(rows: [string, string[]][]) {
  readIdsByUser.clear();
  for (const [userId, ids] of rows) {
    readIdsByUser.set(userId, new Set(ids));
  }
}

function readSet(userId: string) {
  let set = readIdsByUser.get(userId);
  if (!set) {
    set = new Set();
    readIdsByUser.set(userId, set);
  }
  return set;
}

function daysFromAsOf(iso: string) {
  const start = new Date(`${asOfDate()}T12:00:00`);
  const end = new Date(`${iso}T12:00:00`);
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

/** Seeded tickets / payroll / system alerts (demo). */
const STATIC_EVENTS: Omit<AppNotification, "unread">[] = [
  {
    id: "tkt-001",
    kind: "ticket",
    title: "Tenant ticket · GST invoice mismatch",
    body: "Company Admin (Saji Temre) raised a billing ticket for Orange Data Tech seat invoice Mar 2026.",
    href: "/platform/billing",
    createdAt: "2026-03-18T07:20:00.000Z",
    audienceRoles: ["super_admin"],
    companyId: "*",
  },
  {
    id: "tkt-002",
    kind: "ticket",
    title: "SSO enablement requested",
    body: "Company Admin asked Super Admin to enable SSO for Orange Data Tech.",
    href: "/platform/services",
    createdAt: "2026-03-17T14:10:00.000Z",
    audienceRoles: ["super_admin"],
    companyId: "*",
  },
  {
    id: "tkt-003",
    kind: "ticket",
    title: "Helpdesk ticket acknowledged",
    body: "Your access request for the payroll export folder was queued with IT Admin.",
    href: "/m/helpdesk",
    createdAt: "2026-03-18T09:00:00.000Z",
    audienceUserId: "user-company",
    companyId: DEFAULT_COMPANY_ID,
  },
  {
    id: "tkt-004",
    kind: "ticket",
    title: "New company admin ticket",
    body: "Brightwave Labs admin requested a seat count increase before next billing cycle.",
    href: "/companies",
    createdAt: "2026-03-18T08:30:00.000Z",
    audienceRoles: ["super_admin"],
    companyId: "*",
  },
  {
    id: "pay-001",
    kind: "payroll",
    title: "Payroll concern · LOP review",
    body: `Employees need LOP confirmation before the ${monthLabel()} cycle lock.`,
    href: "/payroll",
    createdAt: "2026-03-18T06:45:00.000Z",
    audienceRoles: ["payroll_admin", "payroll_approver", "finance_manager", "hr_head"],
    companyId: DEFAULT_COMPANY_ID,
  },
  {
    id: "pay-002",
    kind: "payroll",
    title: `Payslip ready · ${shortMonthLabel(shiftMonth(asOfDate().slice(0, 7), -1))}`,
    body: `Your ${monthLabel(shiftMonth(asOfDate().slice(0, 7), -1))} payslip is available to download.`,
    href: "/payroll",
    createdAt: "2026-03-05T10:00:00.000Z",
    audienceRoles: [
      "employee",
      "team_lead",
      "reporting_manager",
      "hr_executive",
      "department_head",
    ],
    companyId: DEFAULT_COMPANY_ID,
  },
  {
    id: "pay-003",
    kind: "payroll",
    title: "Bank detail change pending",
    body: "Aman Soni updated salary account details — verify before next credit.",
    href: "/finance",
    createdAt: "2026-03-17T11:20:00.000Z",
    audienceRoles: ["payroll_admin", "finance_manager", "company_admin"],
    companyId: DEFAULT_COMPANY_ID,
  },
  {
    id: "sys-001",
    kind: "system",
    title: "Maintenance window scheduled",
    body: "OrangeHRM will pause brief writes on 22 Mar 2026, 02:00–03:00 IST.",
    href: "/dashboard",
    createdAt: "2026-03-16T12:00:00.000Z",
    audienceRoles: ["company_admin", "hr_head", "super_admin", "it_admin"],
    companyId: "*",
  },
];

function fromLeaveLive(user: AuthUser): Omit<AppNotification, "unread">[] {
  const roleIds = roleIdsOf(user);
  const items: Omit<AppNotification, "unread">[] = [];
  const canApproveLeave =
    can(roleIds, "leave", "approve") || isManagerLike(roleIds) || isHrStaff(roleIds);

  for (const request of leaveRequests) {
    if (!canAccessEmployee(user, request.employeeId)) continue;
    if (request.status === "pending" && canApproveLeave) {
      const isNamedApprover = request.approverId === user.employeeId;
      const isHr = isHrStaff(roleIds);
      // Managers only see requests assigned to them; HR sees org pending.
      if (isNamedApprover || isHr) {
        items.push({
          id: `leave-pending-${request.id}-${user.id}`,
          kind: "leave_approval",
          title: `Leave approval · ${request.employeeName}`,
          body: `${request.type} leave ${request.from} → ${request.to} (${request.days} day${request.days === 1 ? "" : "s"}). ${request.reason.slice(0, 90)}`,
          href: "/leave",
          createdAt: request.submittedAt,
          audienceUserId: user.id,
          companyId: user.companyId,
        });
      }
    }

    if (
      request.employeeId === user.employeeId &&
      (request.status === "approved" || request.status === "rejected") &&
      request.decidedAt
    ) {
      items.push({
        id: `leave-decision-${request.id}`,
        kind: "leave_decision",
        title: `Leave ${request.status}`,
        body: `Your ${request.type} leave (${request.from} → ${request.to}) was ${request.status}${request.approverName ? ` by ${request.approverName}` : ""}.`,
        href: "/leave",
        createdAt: request.decidedAt,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }

    if (
      request.employeeId === user.employeeId &&
      request.status === "approved" &&
      request.from >= asOfDate()
    ) {
      const inDays = Math.max(0, daysFromAsOf(request.from));
      items.push({
        id: `leave-upcoming-self-${request.id}`,
        kind: "leave_upcoming",
        title: inDays === 0 ? "Leave starts today" : `Upcoming leave in ${inDays} day${inDays === 1 ? "" : "s"}`,
        body: `Approved ${request.type} leave starts ${request.from}.`,
        href: "/leave",
        createdAt: request.decidedAt ?? request.submittedAt,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }

    if (
      request.status === "approved" &&
      (isHrStaff(roleIds) || isManagerLike(roleIds)) &&
      request.employeeId !== user.employeeId &&
      request.from <= asOfDate() &&
      request.to >= asOfDate()
    ) {
      items.push({
        id: `on-leave-${request.id}-${user.id}`,
        kind: "on_leave",
        title: `On leave today · ${request.employeeName}`,
        body: `${request.type} leave through ${request.to}.`,
        href: "/team",
        createdAt: `${asOfDate()}T08:00:00.000Z`,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }

    if (
      request.status === "approved" &&
      (isHrStaff(roleIds) || isManagerLike(roleIds)) &&
      request.employeeId !== user.employeeId &&
      request.from > asOfDate() &&
      daysFromAsOf(request.from) <= 14
    ) {
      items.push({
        id: `leave-upcoming-team-${request.id}-${user.id}`,
        kind: "leave_upcoming",
        title: `Upcoming leave · ${request.employeeName}`,
        body: `${request.type} leave from ${request.from} (${daysFromAsOf(request.from)} days away).`,
        href: "/team",
        createdAt: request.decidedAt ?? request.submittedAt,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }
  }

  return items;
}

function fromAttendance(user: AuthUser): Omit<AppNotification, "unread">[] {
  const roleIds = roleIdsOf(user);
  const canApprove =
    can(roleIds, "attendance", "approve") || isManagerLike(roleIds) || isHrStaff(roleIds);
  if (!canApprove) return [];

  return attendanceRequests
    .filter((request) => request.status === "pending" && canAccessEmployee(user, request.employeeId))
    .map((request) => ({
      id: `att-pending-${request.id}-${user.id}`,
      kind: "attendance" as const,
      title: `Attendance request · ${request.employeeName}`,
      body: `${request.kind.replace(/_/g, " ")} for ${request.date}. ${request.note.slice(0, 80)}`,
      href: "/attendance",
      createdAt: request.submittedAt,
      audienceUserId: user.id,
      companyId: user.companyId,
    }));
}

function fromHolidays(user: AuthUser): Omit<AppNotification, "unread">[] {
  return holidays
    .filter((holiday) => holiday.date >= asOfDate() && daysFromAsOf(holiday.date) <= 21)
    .slice(0, 2)
    .map((holiday) => ({
      id: `holiday-${holiday.id}-${user.id}`,
      kind: "leave_upcoming" as const,
      title: `Holiday coming · ${holiday.name}`,
      body: `${holiday.date} · ${holiday.location} (${holiday.type}).`,
      href: "/holidays",
      createdAt: `${asOfDate()}T06:00:00.000Z`,
      audienceUserId: user.id,
      companyId: user.companyId,
    }));
}

function visibleToUser(
  item: Omit<AppNotification, "unread">,
  user: AuthUser,
  roleIds: string[],
): boolean {
  if (item.companyId !== "*" && item.companyId !== user.companyId) return false;

  if (item.audienceUserId) {
    return item.audienceUserId === user.id;
  }

  if (item.audienceRoles?.length) {
    return item.audienceRoles.some((role) => roleIds.includes(role));
  }

  return true;
}

export function listNotificationsForUser(user: AuthUser): AppNotification[] {
  const roleIds = roleIdsOf(user).map(String);
  const reads = readSet(user.id);
  const platformOnly = isPlatformSuperAdminOnly(roleIdsOf(user));

  const pooled: Omit<AppNotification, "unread">[] = platformOnly
    ? [...STATIC_EVENTS]
    : [...STATIC_EVENTS, ...fromLeaveLive(user), ...fromAttendance(user), ...fromHolidays(user)];

  const filtered = pooled.filter((item) => {
    if (platformOnly) {
      return (
        item.companyId === "*" ||
        item.audienceRoles?.includes("super_admin") ||
        item.audienceUserId === user.id
      );
    }
    return visibleToUser(item, user, roleIds);
  });

  const seen = new Set<string>();
  const unique = filtered.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });

  return unique
    .map((item) => ({
      ...item,
      unread: !reads.has(item.id),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function markNotificationRead(userId: string, notificationId: string) {
  readSet(userId).add(notificationId);
}

export function markAllNotificationsRead(user: AuthUser) {
  const items = listNotificationsForUser(user);
  const set = readSet(user.id);
  for (const item of items) set.add(item.id);
}

export function notificationKindLabel(kind: NotificationKind) {
  switch (kind) {
    case "leave_approval":
      return "Approval";
    case "leave_decision":
      return "Leave update";
    case "leave_upcoming":
      return "Upcoming";
    case "on_leave":
      return "On leave";
    case "attendance":
      return "Attendance";
    case "payroll":
      return "Payroll";
    case "ticket":
      return "Ticket";
    case "system":
      return "System";
    default:
      return "Alert";
  }
}
