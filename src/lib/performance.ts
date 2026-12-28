import { isAdminRole } from "@/lib/roles";
import { isHrStaff, isManagerLike, roleIdsOf } from "@/lib/permissions/engine";
import { canAccessEmployee, tenantEmployees } from "@/lib/tenant";
import { asOfDate, monthDateRange } from "@/lib/clock";
import { employees, findEmployee } from "@/lib/data";
import { directReports } from "@/lib/people";
import type { AuthUser } from "@/lib/types";

export type KraStatus = "not_started" | "in_progress" | "at_risk" | "completed";
export type MeetingStatus = "upcoming" | "pending" | "completed" | "cancelled";
export type SkillApproval = "approved" | "pending" | "rejected";
export type GrowthPlanStatus = "active" | "completed";

export type Kra = {
  id: string;
  employeeId: string;
  title: string;
  description: string;
  weight: number;
  progress: number;
  status: KraStatus;
  period: string;
  department: string;
  ownerName: string;
  updatedAt: string;
};

export type OneOnOneMeeting = {
  id: string;
  title: string;
  hostId: string;
  hostName: string;
  participantId: string;
  participantName: string;
  scheduledAt: string;
  durationMins: number;
  status: MeetingStatus;
  type: "career" | "feedback" | "check_in";
  agenda: string;
  notes: string;
};

export type MeetingActionItem = {
  id: string;
  meetingId: string;
  title: string;
  ownerId: string;
  ownerName: string;
  dueDate: string;
  done: boolean;
};

export type AgendaTemplate = {
  id: string;
  name: string;
  items: string[];
  createdBy: string;
};

export type Skill = {
  id: string;
  employeeId: string;
  name: string;
  category: string;
  rating: 1 | 2 | 3;
  approval: SkillApproval;
  employeeName: string;
};

export type GrowthGoal = {
  id: string;
  title: string;
  done: boolean;
};

export type GrowthPlan = {
  id: string;
  employeeId: string;
  employeeName: string;
  title: string;
  period: string;
  status: GrowthPlanStatus;
  goals: GrowthGoal[];
};

export type LearningAchievement = {
  id: string;
  employeeId: string;
  title: string;
  earnedAt: string;
};

let kraSeq = 40;
let meetingSeq = 30;
let actionSeq = 20;
let skillSeq = 80;
let planSeq = 10;
let goalSeq = 40;

function nameOf(id: string) {
  const person = findEmployee(id);
  return person ? `${person.firstName} ${person.lastName}` : "Unknown";
}

function deptOf(id: string) {
  return findEmployee(id)?.department ?? "General";
}

export let kras: Kra[] = [
  {
    id: "kra-001",
    employeeId: "emp-003",
    title: "Deliver Q1 platform reliability goals",
    description: "Keep API error rate under 0.5% and ship two reliability milestones.",
    weight: 30,
    progress: 62,
    status: "in_progress",
    period: "FY 2025-26 · H1",
    department: "Engineering",
    ownerName: "Sourabh Kosti",
    updatedAt: "2026-03-10",
  },
  {
    id: "kra-002",
    employeeId: "emp-003",
    title: "Mentor two junior engineers",
    description: "Complete monthly pairing sessions and document onboarding notes.",
    weight: 20,
    progress: 40,
    status: "in_progress",
    period: "FY 2025-26 · H1",
    department: "Engineering",
    ownerName: "Sourabh Kosti",
    updatedAt: "2026-03-12",
  },
  {
    id: "kra-003",
    employeeId: "emp-002",
    title: "Improve sprint predictability",
    description: "Raise committed vs delivered story points to 90%+ over three sprints.",
    weight: 35,
    progress: 55,
    status: "at_risk",
    period: "FY 2025-26 · H1",
    department: "Engineering",
    ownerName: "Jeet Kumar Narekar",
    updatedAt: "2026-03-14",
  },
  {
    id: "kra-004",
    employeeId: "emp-002",
    title: "Hire two senior engineers",
    description: "Close open L5 roles for backend and platform with strong bar.",
    weight: 25,
    progress: 80,
    status: "in_progress",
    period: "FY 2025-26 · H1",
    department: "Engineering",
    ownerName: "Jeet Kumar Narekar",
    updatedAt: "2026-03-08",
  },
  {
    id: "kra-005",
    employeeId: "emp-001",
    title: "Roll out performance cycle",
    description: "Launch KRAs, calibration, and manager training across departments.",
    weight: 40,
    progress: 70,
    status: "in_progress",
    period: "FY 2025-26 · H1",
    department: "People Operations",
    ownerName: "Harsh Dubey",
    updatedAt: "2026-03-15",
  },
  {
    id: "kra-006",
    employeeId: "emp-007",
    title: "Reduce frontend bundle size",
    description: "Cut main bundle by 15% without regressing Lighthouse scores.",
    weight: 25,
    progress: 20,
    status: "not_started",
    period: "FY 2025-26 · H1",
    department: "Engineering",
    ownerName: "Himanshi Joshi",
    updatedAt: "2026-03-01",
  },
];

export let meetings: OneOnOneMeeting[] = [
  {
    id: "m-001",
    title: "Career check-in",
    hostId: "emp-002",
    hostName: "Jeet Kumar Narekar",
    participantId: "emp-003",
    participantName: "Sourabh Kosti",
    scheduledAt: "2026-03-20T11:00:00",
    durationMins: 30,
    status: "upcoming",
    type: "career",
    agenda: "Growth path, upcoming projects, feedback",
    notes: "",
  },
  {
    id: "m-002",
    title: "Sprint feedback",
    hostId: "emp-002",
    hostName: "Jeet Kumar Narekar",
    participantId: "emp-007",
    participantName: "Himanshi Joshi",
    scheduledAt: "2026-03-19T16:00:00",
    durationMins: 25,
    status: "pending",
    type: "feedback",
    agenda: "Last sprint delivery and blockers",
    notes: "",
  },
  {
    id: "m-003",
    title: "Weekly sync",
    hostId: "emp-001",
    hostName: "Harsh Dubey",
    participantId: "emp-002",
    participantName: "Jeet Kumar Narekar",
    scheduledAt: "2026-03-12T10:30:00",
    durationMins: 30,
    status: "completed",
    type: "check_in",
    agenda: "Team health and hiring",
    notes: "Agreed to accelerate backend hiring this month.",
  },
];

export let actionItems: MeetingActionItem[] = [
  {
    id: "a-001",
    meetingId: "m-003",
    title: "Share updated hiring scorecard",
    ownerId: "emp-002",
    ownerName: "Jeet Kumar Narekar",
    dueDate: "2026-03-18",
    done: false,
  },
  {
    id: "a-002",
    meetingId: "m-003",
    title: "Book calibration dry-run",
    ownerId: "emp-001",
    ownerName: "Harsh Dubey",
    dueDate: "2026-03-21",
    done: true,
  },
  {
    id: "a-003",
    meetingId: "m-001",
    title: "Draft personal development plan",
    ownerId: "emp-003",
    ownerName: "Sourabh Kosti",
    dueDate: "2026-03-25",
    done: false,
  },
];

export let agendaTemplates: AgendaTemplate[] = [
  {
    id: "t-001",
    name: "Career growth",
    items: ["Wins since last meeting", "Skills to build", "Role aspirations", "Support needed"],
    createdBy: "Harsh Dubey",
  },
  {
    id: "t-002",
    name: "Weekly check-in",
    items: ["Priorities this week", "Blockers", "Help needed", "Wellbeing"],
    createdBy: "Jeet Kumar Narekar",
  },
];

const skillCatalog = [
  { name: "TypeScript", category: "Engineering" },
  { name: "React", category: "Engineering" },
  { name: "System design", category: "Engineering" },
  { name: "People management", category: "Leadership" },
  { name: "Coaching", category: "Leadership" },
  { name: "Payroll compliance", category: "Finance" },
  { name: "Stakeholder communication", category: "Soft skills" },
  { name: "SQL", category: "Data" },
];

export let skills: Skill[] = [
  {
    id: "sk-001",
    employeeId: "emp-003",
    name: "TypeScript",
    category: "Engineering",
    rating: 3,
    approval: "approved",
    employeeName: "Sourabh Kosti",
  },
  {
    id: "sk-002",
    employeeId: "emp-003",
    name: "React",
    category: "Engineering",
    rating: 3,
    approval: "approved",
    employeeName: "Sourabh Kosti",
  },
  {
    id: "sk-003",
    employeeId: "emp-003",
    name: "System design",
    category: "Engineering",
    rating: 2,
    approval: "approved",
    employeeName: "Sourabh Kosti",
  },
  {
    id: "sk-004",
    employeeId: "emp-003",
    name: "Stakeholder communication",
    category: "Soft skills",
    rating: 2,
    approval: "pending",
    employeeName: "Sourabh Kosti",
  },
  {
    id: "sk-005",
    employeeId: "emp-002",
    name: "People management",
    category: "Leadership",
    rating: 3,
    approval: "approved",
    employeeName: "Jeet Kumar Narekar",
  },
  {
    id: "sk-006",
    employeeId: "emp-002",
    name: "Coaching",
    category: "Leadership",
    rating: 2,
    approval: "approved",
    employeeName: "Jeet Kumar Narekar",
  },
  {
    id: "sk-007",
    employeeId: "emp-002",
    name: "System design",
    category: "Engineering",
    rating: 3,
    approval: "approved",
    employeeName: "Jeet Kumar Narekar",
  },
  {
    id: "sk-008",
    employeeId: "emp-001",
    name: "People management",
    category: "Leadership",
    rating: 3,
    approval: "approved",
    employeeName: "Harsh Dubey",
  },
  {
    id: "sk-009",
    employeeId: "emp-001",
    name: "Stakeholder communication",
    category: "Soft skills",
    rating: 3,
    approval: "approved",
    employeeName: "Harsh Dubey",
  },
  {
    id: "sk-010",
    employeeId: "emp-007",
    name: "React",
    category: "Engineering",
    rating: 2,
    approval: "approved",
    employeeName: "Himanshi Joshi",
  },
];

export let growthPlans: GrowthPlan[] = [
  {
    id: "gp-001",
    employeeId: "emp-003",
    employeeName: "Sourabh Kosti",
    title: "Growth plan for Sourabh Kosti",
    period: "Q1-2026",
    status: "active",
    goals: [
      { id: "g-001", title: "Complete advanced system design course", done: false },
      { id: "g-002", title: "Lead one cross-team RFC", done: true },
    ],
  },
  {
    id: "gp-002",
    employeeId: "emp-002",
    employeeName: "Jeet Kumar Narekar",
    title: "Growth plan for Jeet Kumar Narekar",
    period: "Q1-2026",
    status: "active",
    goals: [
      { id: "g-003", title: "Finish manager coaching workshop", done: false },
      { id: "g-004", title: "Improve 1:1 cadence consistency", done: false },
    ],
  },
  {
    id: "gp-003",
    employeeId: "emp-001",
    employeeName: "Harsh Dubey",
    title: "Growth plan for Harsh Dubey",
    period: "Q4-2025",
    status: "completed",
    goals: [
      { id: "g-005", title: "Roll out org-wide performance framework", done: true },
      { id: "g-006", title: "Train managers on calibration", done: true },
    ],
  },
];

export let achievements: LearningAchievement[] = [
  {
    id: "ach-001",
    employeeId: "emp-003",
    title: "RFC leadership badge",
    earnedAt: "2026-02-20",
  },
  {
    id: "ach-002",
    employeeId: "emp-001",
    title: "Performance cycle launch",
    earnedAt: "2025-12-10",
  },
];

export function snapshotPerformance() {
  return {
    seq: { kraSeq, meetingSeq, actionSeq, skillSeq, planSeq, goalSeq },
    kras: structuredClone(kras),
    meetings: structuredClone(meetings),
    actionItems: structuredClone(actionItems),
    agendaTemplates: structuredClone(agendaTemplates),
    skills: structuredClone(skills),
    growthPlans: structuredClone(growthPlans),
    achievements: structuredClone(achievements),
  };
}

export function restorePerformance(snapshot: ReturnType<typeof snapshotPerformance>) {
  if (snapshot.seq) {
    kraSeq = snapshot.seq.kraSeq ?? kraSeq;
    meetingSeq = snapshot.seq.meetingSeq ?? meetingSeq;
    actionSeq = snapshot.seq.actionSeq ?? actionSeq;
    skillSeq = snapshot.seq.skillSeq ?? skillSeq;
    planSeq = snapshot.seq.planSeq ?? planSeq;
    goalSeq = snapshot.seq.goalSeq ?? goalSeq;
  }
  if (snapshot.kras) kras = structuredClone(snapshot.kras);
  if (snapshot.meetings) meetings = structuredClone(snapshot.meetings);
  if (snapshot.actionItems) actionItems = structuredClone(snapshot.actionItems);
  if (snapshot.agendaTemplates) agendaTemplates = structuredClone(snapshot.agendaTemplates);
  if (snapshot.skills) skills = structuredClone(snapshot.skills);
  if (snapshot.growthPlans) growthPlans = structuredClone(snapshot.growthPlans);
  if (snapshot.achievements) achievements = structuredClone(snapshot.achievements);
}

export const skillCategories = [...new Set(skillCatalog.map((item) => item.category))].sort();
export const skillNames = skillCatalog.map((item) => item.name);

function canSeeEmployee(viewer: AuthUser, employeeId: string) {
  if (viewer.employeeId === employeeId) return true;
  if (!canAccessEmployee(viewer, employeeId)) return false;
  if (isAdminRole(viewer.role, viewer.roles)) return true;
  return directReports(viewer.employeeId).some((person) => person.id === employeeId);
}

export function kraScopesFor(viewer: AuthUser) {
  const scopes = [{ id: "me", label: "Me" }];
  if (isManagerLike(roleIdsOf(viewer)) || isAdminRole(viewer.role, viewer.roles)) {
    scopes.push({ id: "department", label: "Department" });
  }
  if (isAdminRole(viewer.role, viewer.roles)) {
    scopes.push({ id: "company", label: "Company" });
  }
  return scopes;
}

export function listKras(viewer: AuthUser, scope: string) {
  const self = findEmployee(viewer.employeeId);
  let rows = kras.filter((item) => canSeeEmployee(viewer, item.employeeId));
  if (scope === "me") rows = rows.filter((item) => item.employeeId === viewer.employeeId);
  if (scope === "department" && self) {
    rows = rows.filter((item) => item.department === self.department);
  }
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function addKra(
  viewer: AuthUser,
  input: { title: string; description?: string; weight?: number; employeeId?: string },
) {
  const title = input.title.trim();
  if (!title) throw new Error("KRA title is required.");
  const employeeId = input.employeeId || viewer.employeeId;
  if (!canSeeEmployee(viewer, employeeId)) throw new Error("You cannot add a KRA for that person.");
  const person = findEmployee(employeeId);
  if (!person) throw new Error("Employee not found.");
  kraSeq += 1;
  const row: Kra = {
    id: `kra-${kraSeq}`,
    employeeId,
    title,
    description: input.description?.trim() || "Track progress against this responsibility.",
    weight: Math.min(100, Math.max(5, Number(input.weight) || 20)),
    progress: 0,
    status: "not_started",
    period: "FY 2025-26 · H1",
    department: person.department,
    ownerName: `${person.firstName} ${person.lastName}`,
    updatedAt: asOfDate(),
  };
  kras = [row, ...kras];
  return row;
}

export function updateKra(
  viewer: AuthUser,
  input: { id: string; progress?: number; status?: KraStatus; title?: string },
) {
  const row = kras.find((item) => item.id === input.id);
  if (!row) throw new Error("KRA not found.");
  if (!canSeeEmployee(viewer, row.employeeId)) throw new Error("You cannot update this KRA.");
  if (typeof input.progress === "number") {
    row.progress = Math.min(100, Math.max(0, Math.round(input.progress)));
    if (row.progress === 0) row.status = "not_started";
    else if (row.progress >= 100) row.status = "completed";
    else if (row.status === "not_started") row.status = "in_progress";
  }
  if (input.status) row.status = input.status;
  if (input.title?.trim()) row.title = input.title.trim();
  row.updatedAt = asOfDate();
  return row;
}

export function listMeetings(viewer: AuthUser) {
  return meetings
    .filter(
      (item) =>
        item.hostId === viewer.employeeId ||
        item.participantId === viewer.employeeId ||
        (isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, item.hostId)),
    )
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
}

export function listActionItems(viewer: AuthUser) {
  const meetingIds = new Set(listMeetings(viewer).map((item) => item.id));
  return actionItems
    .filter(
      (item) =>
        meetingIds.has(item.meetingId) ||
        item.ownerId === viewer.employeeId ||
        (isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, item.ownerId)),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function scheduleMeeting(
  viewer: AuthUser,
  input: {
    participantId: string;
    title?: string;
    scheduledAt: string;
    durationMins?: number;
    type?: OneOnOneMeeting["type"];
    agenda?: string;
  },
) {
  const participant = findEmployee(input.participantId);
  if (!participant || !canAccessEmployee(viewer, participant.id)) {
    throw new Error("Choose a participant.");
  }
  if (!input.scheduledAt) throw new Error("Pick a meeting date and time.");
  if (
    !isAdminRole(viewer.role, viewer.roles) &&
    viewer.employeeId !== participant.managerId &&
    viewer.employeeId !== participant.id &&
    !directReports(viewer.employeeId).some((person) => person.id === participant.id)
  ) {
    // Allow peers in same department for demo flexibility for managers/admins already covered
    const self = findEmployee(viewer.employeeId);
    if (!self || self.department !== participant.department) {
      throw new Error("You can only schedule 1:1s with your reports or department peers.");
    }
  }
  meetingSeq += 1;
  const row: OneOnOneMeeting = {
    id: `m-${meetingSeq}`,
    title: input.title?.trim() || "1:1 meeting",
    hostId: viewer.employeeId,
    hostName: viewer.name,
    participantId: participant.id,
    participantName: `${participant.firstName} ${participant.lastName}`,
    scheduledAt: input.scheduledAt,
    durationMins: input.durationMins || 30,
    status: "upcoming",
    type: input.type || "check_in",
    agenda: input.agenda?.trim() || "Wins, blockers, and support needed",
    notes: "",
  };
  meetings = [row, ...meetings];
  return row;
}

export function updateMeeting(
  viewer: AuthUser,
  input: { id: string; status?: MeetingStatus; notes?: string },
) {
  const row = meetings.find((item) => item.id === input.id);
  if (!row) throw new Error("Meeting not found.");
  if (
    row.hostId !== viewer.employeeId &&
    row.participantId !== viewer.employeeId &&
    !(isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, row.hostId))
  ) {
    throw new Error("You cannot update this meeting.");
  }
  if (input.status) row.status = input.status;
  if (typeof input.notes === "string") row.notes = input.notes;
  return row;
}

export function toggleActionItem(viewer: AuthUser, id: string) {
  const row = actionItems.find((item) => item.id === id);
  if (!row) throw new Error("Action item not found.");
  if (
    row.ownerId !== viewer.employeeId &&
    !(isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, row.ownerId))
  ) {
    throw new Error("Only the owner can update this action item.");
  }
  row.done = !row.done;
  return row;
}

export function addActionItem(
  viewer: AuthUser,
  input: { meetingId: string; title: string; dueDate?: string },
) {
  const meeting = meetings.find((item) => item.id === input.meetingId);
  if (!meeting) throw new Error("Meeting not found.");
  if (
    meeting.hostId !== viewer.employeeId &&
    meeting.participantId !== viewer.employeeId &&
    !(isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, meeting.hostId))
  ) {
    throw new Error("You cannot add action items to this meeting.");
  }
  const title = input.title.trim();
  if (!title) throw new Error("Action title is required.");
  actionSeq += 1;
  const row: MeetingActionItem = {
    id: `a-${actionSeq}`,
    meetingId: meeting.id,
    title,
    ownerId: viewer.employeeId,
    ownerName: viewer.name,
    dueDate: input.dueDate || monthDateRange(asOfDate().slice(0, 7)).end,
    done: false,
  };
  actionItems = [row, ...actionItems];
  return row;
}

export function listSkills(viewer: AuthUser, mineOnly = true) {
  let rows = skills;
  const roles = roleIdsOf(viewer);
  const teamViewer =
    isAdminRole(viewer.role, viewer.roles) || isHrStaff(roles) || isManagerLike(roles);
  if (mineOnly || !teamViewer) {
    rows = rows.filter((item) => item.employeeId === viewer.employeeId);
  } else if (isManagerLike(roles) && !isAdminRole(viewer.role, viewer.roles) && !isHrStaff(roles)) {
    const ids = new Set([
      viewer.employeeId,
      ...directReports(viewer.employeeId).map((person) => person.id),
    ]);
    rows = rows.filter((item) => ids.has(item.employeeId));
  }
  return rows.filter((item) => canAccessEmployee(viewer, item.employeeId));
}

export function skillStats(rows: Skill[]) {
  const categories = new Set(rows.map((item) => item.category));
  const avg =
    rows.length === 0
      ? 0
      : Math.round((rows.reduce((sum, item) => sum + item.rating, 0) / rows.length) * 10) / 10;
  return {
    total: rows.length,
    categories: categories.size,
    averageRating: avg,
    maxRating: 3,
    pending: rows.filter((item) => item.approval === "pending").length,
  };
}

export function assignSkill(
  viewer: AuthUser,
  input: { name: string; category?: string; rating?: 1 | 2 | 3; employeeId?: string },
) {
  const name = input.name.trim();
  if (!name) throw new Error("Skill name is required.");
  const employeeId = input.employeeId || viewer.employeeId;
  if (!canSeeEmployee(viewer, employeeId)) throw new Error("You cannot assign skills for that person.");
  const catalog = skillCatalog.find((item) => item.name.toLowerCase() === name.toLowerCase());
  skillSeq += 1;
  const row: Skill = {
    id: `sk-${skillSeq}`,
    employeeId,
    name: catalog?.name || name,
    category: input.category || catalog?.category || "General",
    rating: input.rating || 1,
    approval: viewer.employeeId === employeeId ? "pending" : "approved",
    employeeName: nameOf(employeeId),
  };
  skills = [row, ...skills];
  return row;
}

export function updateSkill(
  viewer: AuthUser,
  input: { id: string; rating?: 1 | 2 | 3; approval?: SkillApproval },
) {
  const row = skills.find((item) => item.id === input.id);
  if (!row) throw new Error("Skill not found.");
  if (!canSeeEmployee(viewer, row.employeeId)) throw new Error("You cannot update this skill.");
  if (input.rating) {
    row.rating = input.rating;
    if (
      row.employeeId === viewer.employeeId &&
      !isAdminRole(viewer.role, viewer.roles) &&
      !isManagerLike(roleIdsOf(viewer))
    ) {
      row.approval = "pending";
    }
  }
  if (
    input.approval &&
    (isAdminRole(viewer.role, viewer.roles) || isManagerLike(roleIdsOf(viewer)))
  ) {
    row.approval = input.approval;
  }
  return row;
}

export function listGrowthPlans(viewer: AuthUser, status?: GrowthPlanStatus) {
  let rows = growthPlans.filter((item) => canSeeEmployee(viewer, item.employeeId));
  if (
    !isAdminRole(viewer.role, viewer.roles) &&
    !isHrStaff(roleIdsOf(viewer)) &&
    !isManagerLike(roleIdsOf(viewer))
  ) {
    rows = rows.filter((item) => item.employeeId === viewer.employeeId);
  }
  if (status) rows = rows.filter((item) => item.status === status);
  return rows;
}

export function listAchievements(viewer: AuthUser) {
  return achievements.filter(
    (item) =>
      item.employeeId === viewer.employeeId ||
      (isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, item.employeeId)),
  );
}

export function createGrowthPlan(viewer: AuthUser, input?: { title?: string; period?: string }) {
  const existing = growthPlans.find(
    (item) => item.employeeId === viewer.employeeId && item.status === "active",
  );
  if (existing) throw new Error("You already have an active growth plan.");
  planSeq += 1;
  const row: GrowthPlan = {
    id: `gp-${planSeq}`,
    employeeId: viewer.employeeId,
    employeeName: viewer.name,
    title: input?.title?.trim() || `Growth plan for ${viewer.name}`,
    period: input?.period?.trim() || "Q1-2026",
    status: "active",
    goals: [],
  };
  growthPlans = [row, ...growthPlans];
  return row;
}

export function addGrowthGoal(viewer: AuthUser, input: { planId: string; title: string }) {
  const plan = growthPlans.find((item) => item.id === input.planId);
  if (!plan) throw new Error("Growth plan not found.");
  if (
    plan.employeeId !== viewer.employeeId &&
    !(isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, plan.employeeId))
  ) {
    throw new Error("You can only add goals to your own plan.");
  }
  const title = input.title.trim();
  if (!title) throw new Error("Goal title is required.");
  goalSeq += 1;
  plan.goals = [{ id: `g-${goalSeq}`, title, done: false }, ...plan.goals];
  return plan;
}

export function toggleGrowthGoal(viewer: AuthUser, input: { planId: string; goalId: string }) {
  const plan = growthPlans.find((item) => item.id === input.planId);
  if (!plan) throw new Error("Growth plan not found.");
  if (
    plan.employeeId !== viewer.employeeId &&
    !(isAdminRole(viewer.role, viewer.roles) && canAccessEmployee(viewer, plan.employeeId))
  ) {
    throw new Error("You can only update your own goals.");
  }
  const goal = plan.goals.find((item) => item.id === input.goalId);
  if (!goal) throw new Error("Goal not found.");
  goal.done = !goal.done;
  if (goal.done && plan.goals.every((item) => item.done)) {
    plan.status = "completed";
    achievements = [
      {
        id: `ach-${Date.now()}`,
        employeeId: plan.employeeId,
        title: `Completed ${plan.period} growth plan`,
        earnedAt: asOfDate(),
      },
      ...achievements,
    ];
  }
  return plan;
}

export function meetingParticipants(viewer: AuthUser) {
  if (isAdminRole(viewer.role, viewer.roles)) {
    return tenantEmployees(viewer)
      .filter((person) => person.id !== viewer.employeeId)
      .map((person) => ({
        id: person.id,
        name: `${person.firstName} ${person.lastName}`,
        designation: person.designation,
      }));
  }
  const reports = directReports(viewer.employeeId);
  if (reports.length > 0) {
    return reports.map((person) => ({
      id: person.id,
      name: `${person.firstName} ${person.lastName}`,
      designation: person.designation,
    }));
  }
  const self = findEmployee(viewer.employeeId);
  return employees
    .filter((person) => person.managerId === self?.managerId && person.id !== viewer.employeeId)
    .map((person) => ({
      id: person.id,
      name: `${person.firstName} ${person.lastName}`,
      designation: person.designation,
    }));
}

export { deptOf };
