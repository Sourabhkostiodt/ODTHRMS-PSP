import { asOfDate } from "@/lib/clock";
import { attendanceRequests, findEmployee, holidaysForCompany, leaveRequests } from "@/lib/data";
import { listManagedDocuments } from "@/lib/documents";
import { companyServiceEnabled } from "@/lib/platform";
import { canDecideLeave } from "@/lib/leave-access";
import { canManageCompanyAssets, listModuleAssetUpdates, listModuleExpenses, listModuleOnboarding, listModuleTickets } from "@/lib/modules";
import { latestFor } from "@/lib/payroll";
import {
  can,
  dataScopeFor,
  isHrStaff,
  isManagerLike,
  isSuperAdmin,
  roleIdsOf,
} from "@/lib/permissions/engine";
import { isAdminRole } from "@/lib/roles";
import { listRevisions } from "@/lib/salary-structures";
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

function isManagerOf(user: AuthUser, employeeId: string) {
  return findEmployee(employeeId)?.managerId === user.employeeId;
}

function canReviewDocuments(user: AuthUser) {
  return isAdminRole(user.role, user.roles) || isHrStaff(roleIdsOf(user));
}

function canApproveAttendance(user: AuthUser, employeeId: string) {
  if (employeeId === user.employeeId) return false;
  if (!canAccessEmployee(user, employeeId)) return false;
  if (isManagerOf(user, employeeId)) return true;
  const roleIds = roleIdsOf(user);
  return can(roleIds, "attendance", "approve") || isManagerLike(roleIds) || isHrStaff(roleIds);
}

function canApproveExpenses(user: AuthUser, employeeId: string) {
  if (employeeId === user.employeeId) return false;
  if (!canAccessEmployee(user, employeeId)) return false;
  if (isManagerOf(user, employeeId)) return true;
  if (!can(roleIdsOf(user), "expenses", "approve")) return false;
  const scope = dataScopeFor(roleIdsOf(user), "expenses");
  if (scope === "organization" || scope === "entity") return true;
  const employee = findEmployee(employeeId);
  const me = findEmployee(user.employeeId);
  if (!employee || !me) return false;
  if (scope === "department") return employee.department === me.department;
  if (scope === "location") return employee.location === me.location;
  if (scope === "reporting" || scope === "team") {
    return employee.managerId === user.employeeId || (scope === "team" && employee.department === me.department);
  }
  return false;
}

function fromLeaveLive(user: AuthUser): Omit<AppNotification, "unread">[] {
  const roleIds = roleIdsOf(user);
  const items: Omit<AppNotification, "unread">[] = [];

  for (const request of leaveRequests) {
    if (!canAccessEmployee(user, request.employeeId)) continue;
    const own = request.employeeId === user.employeeId;
    const approver =
      !own &&
      (canDecideLeave(user, request.employeeId) ||
        request.approverId === user.employeeId ||
        isManagerOf(user, request.employeeId));

    if (request.status === "pending" && own) {
      items.push({
        id: `leave-submitted-${request.id}`,
        kind: "leave_decision",
        title: "Leave request submitted",
        body: `Your ${request.type} leave (${request.from} → ${request.to}) is waiting on ${request.approverName}.`,
        href: "/leave",
        createdAt: request.submittedAt,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }

    if (request.status === "pending" && approver) {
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

    if (
      own &&
      (request.status === "approved" || request.status === "rejected" || request.status === "cancelled") &&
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

    if (own && request.status === "approved" && request.from >= asOfDate()) {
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
      (isHrStaff(roleIds) || isManagerLike(roleIds) || canDecideLeave(user, request.employeeId)) &&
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
      (isHrStaff(roleIds) || isManagerLike(roleIds) || canDecideLeave(user, request.employeeId)) &&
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
  const items: Omit<AppNotification, "unread">[] = [];

  for (const request of attendanceRequests) {
    if (!canAccessEmployee(user, request.employeeId)) continue;
    const own = request.employeeId === user.employeeId;
    const kind = request.kind.replace(/_/g, " ");

    if (request.status === "pending" && own) {
      items.push({
        id: `att-submitted-${request.id}`,
        kind: "attendance",
        title: "Attendance request submitted",
        body: `Your ${kind} request for ${request.date} is waiting for approval.`,
        href: "/attendance",
        createdAt: request.submittedAt,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }

    if (request.status === "pending" && canApproveAttendance(user, request.employeeId)) {
      items.push({
        id: `att-pending-${request.id}-${user.id}`,
        kind: "attendance",
        title: `Attendance request · ${request.employeeName}`,
        body: `${kind} for ${request.date}. ${request.note.slice(0, 80)}`,
        href: "/attendance",
        createdAt: request.submittedAt,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }

    if (
      own &&
      (request.status === "approved" || request.status === "rejected") &&
      request.decidedAt
    ) {
      items.push({
        id: `att-decision-${request.id}`,
        kind: "attendance",
        title: `Attendance ${request.status}`,
        body: `Your ${kind} request for ${request.date} was ${request.status}.`,
        href: "/attendance",
        createdAt: request.decidedAt,
        audienceUserId: user.id,
        companyId: user.companyId,
      });
    }
  }

  return items;
}

function fromHolidays(user: AuthUser): Omit<AppNotification, "unread">[] {
  return holidaysForCompany(user.companyId)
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

function fromPayroll(user: AuthUser): Omit<AppNotification, "unread">[] {
  const items: Omit<AppNotification, "unread">[] = [];
  const slip = latestFor(user.employeeId);
  if (slip) {
    items.push({
      id: `pay-slip-${slip.id}-${user.id}`,
      kind: "payroll",
      title: `Payslip ready · ${slip.payPeriod}`,
      body: `Your ${slip.payPeriod} payslip is available.`,
      href: "/payroll",
      createdAt: `${slip.month}-28T10:00:00.000Z`,
      audienceUserId: user.id,
      companyId: user.companyId,
    });
  }

  const roleIds = roleIdsOf(user);
  const canApproveSalary = can(roleIds, "payroll", "approve");
  const revisions = listRevisions(user.companyId);

  for (const revision of revisions) {
    if (!canAccessEmployee(user, revision.employeeId) && revision.proposedById !== user.id) continue;
    const ownEmployee = revision.employeeId === user.employeeId;
    const proposedByMe = revision.proposedById === user.id;

    if (revision.status === "pending" && proposedByMe) {
      items.push({
        id: `salary-submitted-${revision.id}`,
        kind: "payroll",
        title: "Salary change submitted",
        body: `${revision.employeeName}'s salary change for ${revision.effectiveMonth} is waiting on the payroll approver.`,
        href: "/payroll",
        createdAt: revision.proposedAt,
        audienceUserId: user.id,
        companyId: revision.companyId,
      });
    }

    if (revision.status === "pending" && canApproveSalary && !proposedByMe) {
      items.push({
        id: `salary-pending-${revision.id}-${user.id}`,
        kind: "payroll",
        title: `Salary approval · ${revision.employeeName}`,
        body: `Effective ${revision.effectiveMonth}. ${revision.reason.slice(0, 90)}`,
        href: "/payroll",
        createdAt: revision.proposedAt,
        audienceUserId: user.id,
        companyId: revision.companyId,
      });
    }

    if (
      (revision.status === "approved" || revision.status === "rejected") &&
      revision.reviewedAt &&
      (proposedByMe || ownEmployee)
    ) {
      items.push({
        id: `salary-decision-${revision.id}-${user.id}`,
        kind: "payroll",
        title: `Salary change ${revision.status}`,
        body: ownEmployee
          ? `Your salary change for ${revision.effectiveMonth} was ${revision.status}${revision.reviewedByName ? ` by ${revision.reviewedByName}` : ""}.`
          : `${revision.employeeName}'s salary change for ${revision.effectiveMonth} was ${revision.status}${revision.reviewedByName ? ` by ${revision.reviewedByName}` : ""}.`,
        href: "/payroll",
        createdAt: revision.reviewedAt,
        audienceUserId: user.id,
        companyId: revision.companyId,
      });
    }
  }

  return items;
}

function fromDocuments(user: AuthUser): Omit<AppNotification, "unread">[] {
  const items: Omit<AppNotification, "unread">[] = [];
  const reviewer = canReviewDocuments(user);

  for (const doc of listManagedDocuments()) {
    if (!canAccessEmployee(user, doc.employeeId)) continue;
    const own = doc.employeeId === user.employeeId;
    const uploadedByMe = doc.uploadedById === user.employeeId;
    const companyId = findEmployee(doc.employeeId)?.companyId || user.companyId;
    const uploadedAt = doc.uploadedAt.includes("T") ? doc.uploadedAt : `${doc.uploadedAt}T12:00:00.000Z`;
    const reviewedAt = doc.reviewedAt
      ? doc.reviewedAt.includes("T")
        ? doc.reviewedAt
        : `${doc.reviewedAt}T12:00:00.000Z`
      : uploadedAt;

    if (doc.status === "pending" && (own || uploadedByMe)) {
      items.push({
        id: `doc-submitted-${doc.id}-${user.id}`,
        kind: "system",
        title: "Document submitted",
        body: own
          ? `${doc.title} is waiting for HR review.`
          : `${doc.title} for ${doc.employeeName} is waiting for HR review.`,
        href: "/documents",
        createdAt: uploadedAt,
        audienceUserId: user.id,
        companyId,
      });
    }

    if (doc.status === "pending" && reviewer && !own && !uploadedByMe) {
      items.push({
        id: `doc-pending-${doc.id}-${user.id}`,
        kind: "system",
        title: `Document review · ${doc.employeeName}`,
        body: `${doc.title} · ${doc.category} · uploaded by ${doc.uploadedByName}.`,
        href: "/documents",
        createdAt: uploadedAt,
        audienceUserId: user.id,
        companyId,
      });
    }

    if (
      (doc.status === "approved" || doc.status === "rejected") &&
      own &&
      doc.reviewedAt &&
      daysFromAsOf(doc.reviewedAt.slice(0, 10)) >= -30
    ) {
      items.push({
        id: `doc-decision-${doc.id}-${user.id}`,
        kind: "system",
        title: `Document ${doc.status}`,
        body: `${doc.title} was ${doc.status}${doc.reviewedByName ? ` by ${doc.reviewedByName}` : ""}.`,
        href: "/documents",
        createdAt: reviewedAt,
        audienceUserId: user.id,
        companyId,
      });
    }
  }

  return items;
}

function fromModules(user: AuthUser): Omit<AppNotification, "unread">[] {
  const roleIds = roleIdsOf(user);
  const items: Omit<AppNotification, "unread">[] = [];

  for (const ticket of listModuleTickets()) {
    if (!canAccessEmployee(user, ticket.employeeId)) continue;
    const own = ticket.employeeId === user.employeeId;
    const desk = can(roleIds, "helpdesk", "edit") || can(roleIds, "helpdesk", "view");
    if (!own && !desk) continue;
    if (ticket.status === "closed" && !own) continue;
    const lastReply = ticket.replies[ticket.replies.length - 1];
    items.push({
      id: `tkt-${ticket.id}-${ticket.status}-${ticket.replies.length}-${user.id}`,
      kind: "ticket",
      title: own ? `Your ticket · ${ticket.subject}` : `Helpdesk · ${ticket.subject}`,
      body: lastReply
        ? `${lastReply.by}: ${lastReply.text.slice(0, 90)}`
        : `${ticket.employeeName} · ${ticket.status.replace(/_/g, " ")} · ${ticket.detail.slice(0, 80)}`,
      href: "/m/helpdesk",
      createdAt: lastReply?.at ?? ticket.createdAt,
      audienceUserId: user.id,
      companyId: ticket.companyId,
    });
  }

  for (const claim of listModuleExpenses()) {
    if (!canAccessEmployee(user, claim.employeeId)) continue;
    const own = claim.employeeId === user.employeeId;
    const createdAt = claim.date.includes("T") ? claim.date : `${claim.date}T12:00:00.000Z`;

    if (own && claim.status === "pending") {
      items.push({
        id: `exp-submitted-${claim.id}-${user.id}`,
        kind: "system",
        title: "Expense submitted",
        body: `${claim.category} claim for ₹${claim.amount} is waiting for approval.`,
        href: "/m/expenses",
        createdAt,
        audienceUserId: user.id,
        companyId: claim.companyId,
      });
    }

    if (own && claim.status !== "pending") {
      items.push({
        id: `exp-${claim.id}-${claim.status}-${user.id}`,
        kind: "system",
        title: `Expense ${claim.status}`,
        body: `${claim.category} claim for ₹${claim.amount} is ${claim.status}.`,
        href: "/m/expenses",
        createdAt,
        audienceUserId: user.id,
        companyId: claim.companyId,
      });
    }
    if (claim.status === "pending" && canApproveExpenses(user, claim.employeeId)) {
      items.push({
        id: `exp-pending-${claim.id}-${user.id}`,
        kind: "system",
        title: `Expense approval · ${claim.employeeName}`,
        body: `${claim.category} · ₹${claim.amount}. ${claim.note.slice(0, 80)}`,
        href: "/m/expenses",
        createdAt,
        audienceUserId: user.id,
        companyId: claim.companyId,
      });
    }
  }

  for (const request of listModuleAssetUpdates()) {
    if (!canAccessEmployee(user, request.employeeId) && request.employeeId !== user.employeeId) continue;
    const own = request.employeeId === user.employeeId;
    if (request.status === "pending" && own) {
      items.push({
        id: `asset-update-${request.id}-${user.id}`,
        kind: "system",
        title: "Update your device details",
        body: `${request.requestedByName} asked you to update your assigned equipment. ${request.message}`,
        href: "/m/assets",
        createdAt: request.requestedAt,
        audienceUserId: user.id,
        companyId: request.companyId,
      });
    }
    if (request.status === "completed" && request.completedAt && canManageCompanyAssets(user) && !own) {
      items.push({
        id: `asset-updated-${request.id}-${user.id}`,
        kind: "system",
        title: `Device details updated · ${request.employeeName}`,
        body: `${request.employeeName} updated assigned equipment after your request.`,
        href: "/m/assets",
        createdAt: request.completedAt,
        audienceUserId: user.id,
        companyId: request.companyId,
      });
    }
  }

  for (const row of listModuleOnboarding()) {
    if (row.employeeId !== user.employeeId || row.status !== "active") continue;
    const open = row.tasks.filter((task) => !task.done).length;
    if (open === 0) continue;
    items.push({
      id: `onb-${row.id}-${open}-${user.id}`,
      kind: "system",
      title: "Onboarding tasks open",
      body: `${open} checklist item${open === 1 ? "" : "s"} still need to be completed.`,
      href: "/m/onboarding",
      createdAt: `${row.joinDate}T09:00:00.000Z`,
      audienceUserId: user.id,
      companyId: row.companyId,
    });
  }

  return items;
}

function visibleToUser(
  item: Omit<AppNotification, "unread">,
  user: AuthUser,
  roleIds: string[],
): boolean {
  if (
    item.companyId !== "*" &&
    item.companyId !== user.companyId &&
    !isSuperAdmin(roleIdsOf(user))
  ) {
    return false;
  }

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
  if (
    !isSuperAdmin(roleIdsOf(user)) &&
    !companyServiceEnabled(user.companyId, "in_app_notifications")
  ) {
    return [];
  }
  const reads = readSet(user.id);

  const pooled: Omit<AppNotification, "unread">[] = [
    ...fromLeaveLive(user),
    ...fromAttendance(user),
    ...fromHolidays(user),
    ...fromPayroll(user),
    ...fromDocuments(user),
    ...fromModules(user),
  ];

  const filtered = pooled.filter((item) => visibleToUser(item, user, roleIds));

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
