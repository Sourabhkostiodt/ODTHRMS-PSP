import { asOfDate } from "@/lib/clock";
import { employees, findEmployee } from "@/lib/data";
import { can, dataScopeFor, isSuperAdmin, roleIdsOf } from "@/lib/permissions/engine";
import { canAccessEmployee, tenantEmployees, viewerCompanyId } from "@/lib/tenant";
import type { AuthUser, Employee } from "@/lib/types";

export const WORK_MODULES = [
  "recruitment",
  "onboarding",
  "expenses",
  "learning",
  "assets",
  "helpdesk",
  "reports",
  "compliance",
  "workflows",
  "audit",
] as const;

export type WorkModule = (typeof WORK_MODULES)[number];

export function isWorkModule(value: string): value is WorkModule {
  return (WORK_MODULES as readonly string[]).includes(value);
}

type OnboardingTask = {
  id: string;
  label: string;
  owner: "hr" | "it" | "manager" | "employee";
  done: boolean;
};

type OnboardingCase = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  buddyName: string;
  joinDate: string;
  status: "active" | "completed";
  tasks: OnboardingTask[];
};

type Job = {
  id: string;
  companyId: string;
  title: string;
  department: string;
  openings: number;
  status: "open" | "closed";
  published: boolean;
  board: string;
};

type Candidate = {
  id: string;
  companyId: string;
  jobId: string;
  name: string;
  email: string;
  stage: "applied" | "screening" | "interview" | "offer" | "joined" | "rejected";
  resume: string;
  skills: string;
  score: number | null;
  scoreNote: string;
};

type Expense = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  category: string;
  amount: number;
  date: string;
  note: string;
  status: "pending" | "approved" | "rejected" | "paid";
};

type Course = {
  id: string;
  companyId: string;
  title: string;
  hours: number;
};

type Enrollment = {
  id: string;
  companyId: string;
  courseId: string;
  employeeId: string;
  employeeName: string;
  progress: number;
  status: "in_progress" | "done";
};

type Asset = {
  id: string;
  companyId: string;
  tag: string;
  name: string;
  category: string;
  status: "spare" | "assigned" | "repair";
  employeeId: string | null;
  employeeName: string;
  serial: string;
  model: string;
  os: string;
  notes: string;
  updatedAt: string | null;
};

type AssetUpdateRequest = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  assetId: string | null;
  message: string;
  requestedAt: string;
  requestedById: string;
  requestedByName: string;
  status: "pending" | "completed";
  completedAt: string | null;
};

type Ticket = {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  subject: string;
  detail: string;
  priority: "low" | "normal" | "high";
  status: "open" | "in_progress" | "closed";
  createdAt: string;
  replies: { by: string; text: string; at: string }[];
};

type ComplianceItem = {
  id: string;
  companyId: string;
  code: string;
  title: string;
  period: string;
  dueDate: string;
  status: "due" | "filed";
};

type Workflow = {
  id: string;
  companyId: string;
  name: string;
  trigger: string;
  active: boolean;
  steps: string[];
};

type AuditEvent = {
  id: string;
  companyId: string;
  at: string;
  actorName: string;
  action: string;
  detail: string;
};

type ModuleStore = {
  seq: number;
  onboarding: OnboardingCase[];
  jobs: Job[];
  candidates: Candidate[];
  expenses: Expense[];
  courses: Course[];
  enrollments: Enrollment[];
  assets: Asset[];
  assetUpdates: AssetUpdateRequest[];
  tickets: Ticket[];
  compliance: ComplianceItem[];
  workflows: Workflow[];
  audit: AuditEvent[];
};

const DAY_ONE_TASKS: Omit<OnboardingTask, "id" | "done">[] = [
  { label: "Laptop ready", owner: "it" },
  { label: "Accounts created", owner: "it" },
  { label: "Buddy assigned", owner: "hr" },
  { label: "Policy signed", owner: "employee" },
  { label: "Documents verified", owner: "hr" },
  { label: "Welcome session done", owner: "manager" },
];

let store: ModuleStore = emptyStore();

function emptyStore(): ModuleStore {
  return {
    seq: 1,
    onboarding: [],
    jobs: [],
    candidates: [],
    expenses: [],
    courses: [],
    enrollments: [],
    assets: [],
    assetUpdates: [],
    tickets: [],
    compliance: [],
    workflows: [],
    audit: [],
  };
}

function nextId(prefix: string) {
  const id = `${prefix}-${store.seq}`;
  store.seq += 1;
  return id;
}

function personName(employee: Employee) {
  return employee.displayName || `${employee.firstName} ${employee.lastName}`.trim();
}

function makeAsset(input: {
  companyId: string;
  tag: string;
  name: string;
  category: string;
  status: Asset["status"];
  employeeId?: string | null;
  employeeName?: string;
  serial?: string;
  model?: string;
  os?: string;
  notes?: string;
}): Asset {
  return {
    id: nextId("asset"),
    companyId: input.companyId,
    tag: input.tag,
    name: input.name,
    category: input.category,
    status: input.status,
    employeeId: input.employeeId ?? null,
    employeeName: input.employeeName ?? "",
    serial: input.serial ?? `${input.tag}-SN`,
    model: input.model ?? input.name,
    os: input.os ?? (input.category === "Laptop" ? "Windows 11" : ""),
    notes: input.notes ?? "",
    updatedAt: null,
  };
}

function normalizeAsset(row: Asset): Asset {
  return {
    ...row,
    serial: row.serial || `${row.tag}-SN`,
    model: row.model || row.name,
    os: row.os || (row.category === "Laptop" ? "Windows 11" : ""),
    notes: row.notes || "",
    updatedAt: row.updatedAt ?? null,
  };
}

function applyDeviceDetails(asset: Asset, body: Record<string, unknown>, allowRename: boolean) {
  if (allowRename) {
    const name = text(body.name);
    if (name) asset.name = name;
  }
  if ("serial" in body) asset.serial = text(body.serial) || asset.serial;
  if ("model" in body) asset.model = text(body.model) || asset.model;
  if ("os" in body) asset.os = text(body.os) || asset.os;
  if ("notes" in body) asset.notes = text(body.notes);
  asset.updatedAt = new Date().toISOString();
}

export function canManageCompanyAssets(user: AuthUser) {
  const roles = roleIdsOf(user);
  return roles.includes("it_admin") || isSuperAdmin(roles);
}

function requireItAssetManager(user: AuthUser) {
  if (!canManageCompanyAssets(user)) {
    throw new Error("Only IT Admin can manage company equipment.");
  }
}

function ensureAssetInventory() {
  store.assets = store.assets.map((row) => normalizeAsset(row));
  if (!store.assetUpdates) store.assetUpdates = [];
  for (const companyId of companyIdsWithPeople()) {
    const people = companyPeople(companyId);
    for (const person of people) {
      const hasLaptop = store.assets.some(
        (row) => row.companyId === companyId && row.employeeId === person.id && row.category === "Laptop",
      );
      if (hasLaptop) continue;
      store.assets.push(
        makeAsset({
          companyId,
          tag: `${companyId}-LT-${person.id}`,
          name: `${personName(person)} laptop`,
          category: "Laptop",
          status: "assigned",
          employeeId: person.id,
          employeeName: personName(person),
          serial: `${companyId}-SN-${person.id}`,
          model: "Latitude 5440",
          os: "Windows 11",
        }),
      );
    }
    if (!store.assets.some((row) => row.companyId === companyId && row.status === "spare")) {
      store.assets.push(
        makeAsset({
          companyId,
          tag: `${companyId}-LT-SPARE`,
          name: "Spare laptop",
          category: "Laptop",
          status: "spare",
          serial: `${companyId}-SN-SPARE`,
          model: "Latitude 5440",
          os: "Windows 11",
        }),
      );
    }
  }
}

function companyPeople(companyId: string) {
  return employees.filter((employee) => (employee.companyId || "co-odt") === companyId);
}

function tasksFor(doneLabels: string[] = []): OnboardingTask[] {
  return DAY_ONE_TASKS.map((task) => ({
    ...task,
    id: nextId("task"),
    done: doneLabels.includes(task.label),
  }));
}

function companyIdsWithPeople() {
  return [...new Set(employees.map((employee) => employee.companyId || "co-odt"))];
}

function pickBuddy(companyId: string, employeeId: string, managerId?: string | null) {
  const manager = managerId ? findEmployee(managerId) : null;
  if (manager && manager.id !== employeeId && (manager.companyId || "co-odt") === companyId) return manager;
  return (
    companyPeople(companyId).find(
      (person) => person.id !== employeeId && /people|hr|human/i.test(`${person.department} ${person.designation}`),
    ) ?? companyPeople(companyId).find((person) => person.id !== employeeId) ?? null
  );
}

function seedCompany(companyId: string, joinerId: string, buddyId: string, employeeId: string) {
  const joiner = findEmployee(joinerId);
  const buddy = findEmployee(buddyId) ?? pickBuddy(companyId, joinerId, joiner?.managerId);
  const worker = findEmployee(employeeId);
  if (!joiner || !worker) return;

  store.onboarding.push({
    id: nextId("onb"),
    companyId,
    employeeId: joiner.id,
    employeeName: personName(joiner),
    buddyName: buddy ? personName(buddy) : "People Ops",
    joinDate: joiner.joinDate || asOfDate(),
    status: "active",
    tasks: tasksFor(["Laptop ready", "Accounts created"]),
  });
  if (worker.id !== joiner.id) {
    store.onboarding.push({
      id: nextId("onb"),
      companyId,
      employeeId: worker.id,
      employeeName: personName(worker),
      buddyName: buddy ? personName(buddy) : "People Ops",
      joinDate: worker.joinDate || asOfDate(),
      status: "active",
      tasks: tasksFor(["Laptop ready", "Accounts created", "Buddy assigned"]),
    });
  }

  const jobId = nextId("job");
  store.jobs.push({
    id: jobId,
    companyId,
    title: "Software Engineer",
    department: joiner.department || "Engineering",
    openings: 2,
    status: "open",
    published: true,
    board: "Career page",
  });
  store.candidates.push(
    {
      id: nextId("cand"),
      companyId,
      jobId,
      name: "Riya Sharma",
      email: `riya.sharma@${companyId}.demo`,
      stage: "interview",
      resume: "",
      skills: "",
      score: null,
      scoreNote: "",
    },
    {
      id: nextId("cand"),
      companyId,
      jobId,
      name: "Aman Verma",
      email: `aman.verma@${companyId}.demo`,
      stage: "offer",
      resume: "",
      skills: "",
      score: null,
      scoreNote: "",
    },
  );

  store.expenses.push({
    id: nextId("exp"),
    companyId,
    employeeId: worker.id,
    employeeName: personName(worker),
    category: "Travel",
    amount: 1850,
    date: asOfDate(),
    note: "Client visit cab fare",
    status: "pending",
  });

  const courseId = nextId("course");
  store.courses.push(
    { id: courseId, companyId, title: "Workplace safety", hours: 2 },
    { id: nextId("course"), companyId, title: "Secure coding basics", hours: 4 },
  );
  store.enrollments.push({
    id: nextId("enr"),
    companyId,
    courseId,
    employeeId: worker.id,
    employeeName: personName(worker),
    progress: 40,
    status: "in_progress",
  });

  store.assets.push(
    makeAsset({
      companyId,
      tag: `${companyId}-LT-01`,
      name: "Dell Latitude 5440",
      category: "Laptop",
      status: "assigned",
      employeeId: worker.id,
      employeeName: personName(worker),
      serial: `${companyId}-SN-01`,
      model: "Latitude 5440",
      os: "Windows 11",
    }),
    makeAsset({
      companyId,
      tag: `${companyId}-LT-02`,
      name: "Spare laptop",
      category: "Laptop",
      status: "spare",
      serial: `${companyId}-SN-02`,
      model: "Latitude 5440",
      os: "Windows 11",
    }),
  );

  store.tickets.push({
    id: nextId("tkt"),
    companyId,
    employeeId: worker.id,
    employeeName: personName(worker),
    subject: "VPN access",
    detail: "Cannot connect to the office VPN from home.",
    priority: "high",
    status: "open",
    createdAt: `${asOfDate()}T09:00:00.000Z`,
    replies: [],
  });

  const month = asOfDate().slice(0, 7);
  store.compliance.push(
    { id: nextId("cmp"), companyId, code: "PF", title: "Provident fund return", period: month, dueDate: `${month}-15`, status: "due" },
    { id: nextId("cmp"), companyId, code: "ESI", title: "ESI contribution", period: month, dueDate: `${month}-15`, status: "due" },
    { id: nextId("cmp"), companyId, code: "PT", title: "Professional tax", period: month, dueDate: `${month}-20`, status: "filed" },
    { id: nextId("cmp"), companyId, code: "TDS", title: "TDS deposit", period: month, dueDate: `${month}-07`, status: "filed" },
  );

  store.workflows.push(
    { id: nextId("wf"), companyId, name: "Leave approval", trigger: "Leave request submitted", active: true, steps: ["Employee", "Reporting manager", "HR"] },
    { id: nextId("wf"), companyId, name: "Expense approval", trigger: "Expense claim submitted", active: true, steps: ["Employee", "Manager", "Finance"] },
    { id: nextId("wf"), companyId, name: "Document review", trigger: "Document uploaded", active: true, steps: ["Employee", "HR"] },
  );

  store.audit.push({
    id: nextId("aud"),
    companyId,
    at: new Date().toISOString(),
    actorName: "System",
    action: "seed",
    detail: "Module records prepared for this company.",
  });
}

const DEMO_SEEDS: Record<string, { joinerId: string; buddyId: string; employeeId: string }> = {
  "co-odt": { joinerId: "emp-024", buddyId: "emp-001", employeeId: "emp-003" },
  "co-northpeak": { joinerId: "emp-np-002", buddyId: "emp-np-010", employeeId: "emp-np-002" },
  "co-brightwave": { joinerId: "emp-bw-002", buddyId: "emp-bw-001", employeeId: "emp-bw-002" },
};

function demoSeedFor(companyId: string) {
  const known = DEMO_SEEDS[companyId];
  if (known && findEmployee(known.joinerId) && findEmployee(known.employeeId)) return known;
  const people = companyPeople(companyId);
  const joiner =
    people.find((person) => person.status === "probation") ??
    [...people].sort((a, b) => (b.joinDate || "").localeCompare(a.joinDate || ""))[0];
  if (!joiner) return null;
  const buddy = pickBuddy(companyId, joiner.id, joiner.managerId);
  return { joinerId: joiner.id, buddyId: buddy?.id ?? joiner.id, employeeId: joiner.id };
}

export function ensureModuleSeed() {
  for (const companyId of companyIdsWithPeople()) {
    const seed = demoSeedFor(companyId);
    if (!seed) continue;
    if (!store.jobs.some((row) => row.companyId === companyId)) {
      seedCompany(companyId, seed.joinerId, seed.buddyId, seed.employeeId);
    }
    const worker = findEmployee(seed.employeeId);
    if (worker && !store.onboarding.some((row) => row.employeeId === worker.id)) {
      const buddy = pickBuddy(companyId, worker.id, worker.managerId);
      store.onboarding.push({
        id: nextId("onb"),
        companyId,
        employeeId: worker.id,
        employeeName: personName(worker),
        buddyName: buddy ? personName(buddy) : "People Ops",
        joinDate: worker.joinDate || asOfDate(),
        status: "active",
        tasks: tasksFor(["Laptop ready", "Accounts created", "Buddy assigned"]),
      });
    }
  }
  for (const row of store.onboarding) {
    const person = findEmployee(row.employeeId);
    const staleBuddy = row.buddyName === row.employeeName || (row.employeeId === "emp-024" && row.buddyName === "Sourabh Kosti");
    if (!staleBuddy || !person) continue;
    const buddy = pickBuddy(row.companyId, person.id, person.managerId);
    if (buddy) row.buddyName = personName(buddy);
  }
  ensureAssetInventory();
  for (const job of store.jobs) {
    job.published = job.published ?? false;
    job.board = job.board ?? "";
  }
  for (const candidate of store.candidates) {
    candidate.resume = candidate.resume ?? "";
    candidate.skills = candidate.skills ?? "";
    candidate.score = candidate.score ?? null;
    candidate.scoreNote = candidate.scoreNote ?? "";
  }
}

export function publishedJobs(companyId: string) {
  ensureModuleSeed();
  return store.jobs
    .filter((row) => row.companyId === companyId && row.status === "open" && row.published)
    .map((row) => ({ id: row.id, title: row.title, department: row.department, openings: row.openings, board: row.board }));
}

export function applyFromCareerPage(input: { jobId: string; name: string; email: string; resume: string }) {
  ensureModuleSeed();
  const job = store.jobs.find((item) => item.id === input.jobId && item.status === "open" && item.published);
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!job) throw new Error("That job is not open on the career page.");
  if (name.length < 2) throw new Error("Enter the candidate name.");
  if (!email.includes("@")) throw new Error("Enter a valid email.");
  if (store.candidates.some((row) => row.jobId === job.id && row.email.toLowerCase() === email && row.stage !== "rejected")) {
    throw new Error("This email already applied for the job.");
  }
  const resume = input.resume.trim();
  const skills = ["react", "node", "python", "java", "sql", "testing"].filter((skill) => resume.toLowerCase().includes(skill));
  store.candidates.unshift({
    id: nextId("cand"),
    companyId: job.companyId,
    jobId: job.id,
    name,
    email,
    stage: resume.length >= 10 ? "screening" : "applied",
    resume: resume.slice(0, 4000),
    skills: skills.join(", "),
    score: null,
    scoreNote: "",
  });
}

export function offerCandidates(companyId: string) {
  ensureModuleSeed();
  return store.candidates
    .filter((row) => row.companyId === companyId && (row.stage === "interview" || row.stage === "offer"))
    .map((row) => {
      const job = store.jobs.find((item) => item.id === row.jobId);
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        jobTitle: job?.title ?? "New hire",
        department: job?.department ?? "General",
        stage: row.stage,
      };
    });
}

export function findOfferCandidate(candidateId: string, companyId: string) {
  ensureModuleSeed();
  return offerCandidates(companyId).find((row) => row.id === candidateId) ?? null;
}

export function markCandidateStage(candidateId: string, companyId: string, stage: Candidate["stage"]) {
  ensureModuleSeed();
  const row = store.candidates.find((item) => item.id === candidateId && item.companyId === companyId);
  if (row) row.stage = stage;
}

export function openJoinerOnboarding(employee: Employee) {
  ensureModuleSeed();
  if (store.onboarding.some((row) => row.employeeId === employee.id && row.status === "active")) return;
  const companyId = employee.companyId || "co-odt";
  const buddy = pickBuddy(companyId, employee.id, employee.managerId);
  store.onboarding.unshift({
    id: nextId("onb"),
    companyId,
    employeeId: employee.id,
    employeeName: personName(employee),
    buddyName: buddy ? personName(buddy) : "People Ops",
    joinDate: employee.joinDate || asOfDate(),
    status: "active",
    tasks: tasksFor(),
  });
}

ensureModuleSeed();

function recordAudit(user: AuthUser, action: string, detail: string) {
  store.audit.unshift({
    id: nextId("aud"),
    companyId: viewerCompanyId(user),
    at: new Date().toISOString(),
    actorName: user.name,
    action,
    detail,
  });
}

function inScope(user: AuthUser, moduleId: WorkModule, employeeId: string) {
  if (!canAccessEmployee(user, employeeId)) return false;
  const scope = dataScopeFor(roleIdsOf(user), moduleId);
  if (scope === "own") return employeeId === user.employeeId;
  if (employeeId === user.employeeId) return true;
  const person = findEmployee(employeeId);
  const me = findEmployee(user.employeeId);
  if (!person || !me) return scope === "organization" || scope === "entity";
  if (scope === "reporting" || scope === "team") {
    return person.managerId === user.employeeId || person.department === me.department && scope === "team";
  }
  if (scope === "department") return person.department === me.department;
  if (scope === "location") return person.location === me.location;
  return true;
}

function companyRows<T extends { companyId: string }>(user: AuthUser, rows: T[]) {
  const companyId = viewerCompanyId(user);
  if (roleIdsOf(user).includes("super_admin")) return rows;
  return rows.filter((row) => row.companyId === companyId);
}

function requireAction(user: AuthUser, moduleId: WorkModule, action: "view" | "create" | "edit" | "approve" | "reject" | "export" | "configure") {
  if (!can(roleIdsOf(user), moduleId, action)) {
    throw new Error("You do not have permission for this action.");
  }
}

function refreshOnboarding(row: OnboardingCase) {
  row.status = row.tasks.every((task) => task.done) ? "completed" : "active";
}

export function moduleAccess(user: AuthUser, moduleId: WorkModule) {
  const roles = roleIdsOf(user);
  return {
    canView: can(roles, moduleId, "view"),
    canCreate: can(roles, moduleId, "create"),
    canEdit: can(roles, moduleId, "edit") || can(roles, moduleId, "configure"),
    canApprove: can(roles, moduleId, "approve"),
    canReject: can(roles, moduleId, "reject"),
    canExport: can(roles, moduleId, "export"),
    canConfigure: can(roles, moduleId, "configure"),
    scope: dataScopeFor(roles, moduleId),
  };
}

function withViewer<T extends Record<string, unknown>>(user: AuthUser, moduleId: WorkModule, payload: T) {
  const scope = dataScopeFor(roleIdsOf(user), moduleId);
  return {
    ...payload,
    viewer: {
      employeeId: user.employeeId,
      canManageChecklist: can(roleIdsOf(user), moduleId, "edit") && scope !== "own",
    },
  };
}

export function modulePayload(user: AuthUser, moduleId: WorkModule) {
  ensureModuleSeed();
  const access = moduleAccess(user, moduleId);
  if (!access.canView) throw new Error("This module is not part of your roles.");
  const people = tenantEmployees(user)
    .filter((employee) => inScope(user, moduleId, employee.id) || access.scope !== "own")
    .map((employee) => ({ id: employee.id, name: personName(employee), department: employee.department }));

  if (moduleId === "onboarding") {
    const rows = companyRows(user, store.onboarding).filter((row) => inScope(user, moduleId, row.employeeId));
    const tasks = rows.flatMap((row) => row.tasks);
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "Active", value: rows.filter((row) => row.status === "active").length },
        { label: "Tasks", value: tasks.filter((task) => !task.done).length },
        { label: "Done", value: tasks.filter((task) => task.done).length },
      ],
      rows,
    });
  }

  if (moduleId === "recruitment") {
    const jobs = companyRows(user, store.jobs);
    const candidates = companyRows(user, store.candidates);
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "Open", value: jobs.filter((job) => job.status === "open").length },
        { label: "Offers", value: candidates.filter((row) => row.stage === "offer").length },
        { label: "Joined", value: candidates.filter((row) => row.stage === "joined").length },
      ],
      jobs,
      candidates,
    });
  }

  if (moduleId === "expenses") {
    const rows = companyRows(user, store.expenses).filter((row) => inScope(user, moduleId, row.employeeId));
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "Pending", value: rows.filter((row) => row.status === "pending").length },
        { label: "Paid", value: rows.filter((row) => row.status === "paid").length },
        { label: "Open amount", value: rows.filter((row) => row.status === "pending").reduce((sum, row) => sum + row.amount, 0) },
      ],
      rows,
    });
  }

  if (moduleId === "learning") {
    const courses = companyRows(user, store.courses);
    const enrollments = companyRows(user, store.enrollments).filter((row) => inScope(user, moduleId, row.employeeId));
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "Courses", value: courses.length },
        { label: "In progress", value: enrollments.filter((row) => row.status === "in_progress").length },
        { label: "Done", value: enrollments.filter((row) => row.status === "done").length },
      ],
      courses,
      enrollments,
    });
  }

  if (moduleId === "assets") {
    const manage = canManageCompanyAssets(user);
    const orgView = manage || access.scope !== "own";
    const companyAssets = companyRows(user, store.assets).map((row) => normalizeAsset(row));
    const visible = orgView ? companyAssets : companyAssets.filter((row) => row.employeeId === user.employeeId);
    const roster = orgView
      ? tenantEmployees(user)
      : tenantEmployees(user).filter((employee) => employee.id === user.employeeId);
    const employeesWithGear = roster
      .map((employee) => ({
        id: employee.id,
        name: personName(employee),
        department: employee.department,
        designation: employee.designation,
        assets: visible.filter((row) => row.employeeId === employee.id),
        pendingUpdate: store.assetUpdates.some(
          (request) => request.employeeId === employee.id && request.status === "pending",
        ),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const updateRequests = store.assetUpdates.filter((request) => {
      if (request.companyId !== viewerCompanyId(user) && !isSuperAdmin(roleIdsOf(user))) return false;
      if (manage || orgView) return true;
      return request.employeeId === user.employeeId;
    });
    return withViewer(user, moduleId, {
      access: {
        ...access,
        canCreate: manage,
        canEdit: manage,
        canConfigure: manage,
      },
      canManageAssets: manage,
      companyAssets: orgView,
      people: employeesWithGear.map((row) => ({ id: row.id, name: row.name, department: row.department })),
      stats: [
        { label: "Employees", value: employeesWithGear.length },
        { label: "Assigned", value: visible.filter((row) => row.status === "assigned").length },
        { label: "Spare", value: visible.filter((row) => row.status === "spare").length },
        { label: "Repair", value: visible.filter((row) => row.status === "repair").length },
      ],
      rows: visible,
      employees: employeesWithGear,
      updateRequests,
    });
  }

  if (moduleId === "helpdesk") {
    const rows = companyRows(user, store.tickets).filter((row) => inScope(user, moduleId, row.employeeId));
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "Open", value: rows.filter((row) => row.status !== "closed").length },
        { label: "High", value: rows.filter((row) => row.priority === "high" && row.status !== "closed").length },
        { label: "Closed", value: rows.filter((row) => row.status === "closed").length },
      ],
      rows,
    });
  }

  if (moduleId === "reports") {
    const companyId = viewerCompanyId(user);
    const headcount = tenantEmployees(user).length;
    const rows = [
      { label: "Headcount", value: String(headcount) },
      { label: "Active onboarding", value: String(companyRows(user, store.onboarding).filter((row) => row.status === "active").length) },
      { label: "Open jobs", value: String(companyRows(user, store.jobs).filter((row) => row.status === "open").length) },
      { label: "Pending expenses", value: String(companyRows(user, store.expenses).filter((row) => row.status === "pending").length) },
      { label: "Open tickets", value: String(companyRows(user, store.tickets).filter((row) => row.status !== "closed").length) },
      { label: "Compliance due", value: String(companyRows(user, store.compliance).filter((row) => row.status === "due").length) },
      { label: "Company", value: companyId },
    ];
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "People", value: headcount },
        { label: "Pending", value: rows[3].value },
        { label: "Due", value: rows[5].value },
      ],
      rows,
    });
  }

  if (moduleId === "compliance") {
    const rows = companyRows(user, store.compliance);
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "Filings", value: rows.length },
        { label: "Due", value: rows.filter((row) => row.status === "due").length },
        { label: "Filed", value: rows.filter((row) => row.status === "filed").length },
      ],
      rows,
    });
  }

  if (moduleId === "workflows") {
    const rows = companyRows(user, store.workflows);
    return withViewer(user, moduleId, {
      access,
      people,
      stats: [
        { label: "Flows", value: rows.length },
        { label: "Active", value: rows.filter((row) => row.active).length },
        { label: "Paused", value: rows.filter((row) => !row.active).length },
      ],
      rows,
      queues: {
        leave: "Leave requests use the leave approval flow.",
        expenses: companyRows(user, store.expenses).filter((row) => row.status === "pending").length,
        onboarding: companyRows(user, store.onboarding).filter((row) => row.status === "active").length,
      },
    });
  }

  const rows = companyRows(user, store.audit);
  return withViewer(user, moduleId, {
    access,
    people,
    stats: [
      { label: "Events", value: rows.length },
      { label: "Users", value: new Set(rows.map((row) => row.actorName)).size },
      { label: "Today", value: rows.filter((row) => row.at.startsWith(asOfDate())).length },
    ],
    rows,
  });
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

export function runModuleAction(user: AuthUser, moduleId: WorkModule, body: Record<string, unknown>) {
  ensureModuleSeed();
  const action = text(body.action);
  const companyId = viewerCompanyId(user);

  if (moduleId === "onboarding" && action === "start") {
    requireAction(user, moduleId, "create");
    const employee = findEmployee(text(body.employeeId));
    if (!employee || !canAccessEmployee(user, employee.id)) throw new Error("Choose an employee in your company.");
    if (store.onboarding.some((row) => row.employeeId === employee.id && row.status === "active")) {
      throw new Error("This employee already has an active onboarding.");
    }
    const buddy = findEmployee(text(body.buddyId));
    store.onboarding.unshift({
      id: nextId("onb"),
      companyId: employee.companyId || companyId,
      employeeId: employee.id,
      employeeName: personName(employee),
      buddyName: buddy && canAccessEmployee(user, buddy.id) ? personName(buddy) : "People Ops",
      joinDate: employee.joinDate || asOfDate(),
      status: "active",
      tasks: tasksFor(),
    });
    recordAudit(user, "onboarding.start", `Started onboarding for ${personName(employee)}.`);
  } else if (moduleId === "onboarding" && action === "toggle_task") {
    const row = store.onboarding.find((item) => item.id === text(body.id));
    if (!row || !canAccessEmployee(user, row.employeeId)) throw new Error("Onboarding record not found.");
    const own = row.employeeId === user.employeeId;
    const orgEditor = can(roleIdsOf(user), moduleId, "edit") && dataScopeFor(roleIdsOf(user), moduleId) !== "own";
    if (!own && !orgEditor) throw new Error("You cannot update this checklist.");
    const task = row.tasks.find((item) => item.id === text(body.taskId));
    if (!task) throw new Error("Checklist item not found.");
    if (!orgEditor && task.owner !== "employee") {
      throw new Error("HR or IT completes this checklist item.");
    }
    task.done = !task.done;
    refreshOnboarding(row);
    recordAudit(user, "onboarding.task", `${task.label} marked ${task.done ? "done" : "open"} for ${row.employeeName}.`);
  } else if (moduleId === "recruitment" && action === "add_job") {
    requireAction(user, moduleId, "create");
    const title = text(body.title);
    if (!title) throw new Error("Enter a job title.");
    store.jobs.unshift({
      id: nextId("job"),
      companyId,
      title,
      department: text(body.department) || "General",
      openings: Math.max(1, Number(body.openings) || 1),
      status: "open",
      published: false,
      board: "",
    });
    recordAudit(user, "recruitment.job", `Opened ${title}.`);
  } else if (moduleId === "recruitment" && action === "add_candidate") {
    requireAction(user, moduleId, "create");
    const job = store.jobs.find((item) => item.id === text(body.jobId) && item.companyId === companyId);
    if (!job) throw new Error("Choose an open job.");
    const name = text(body.name);
    if (!name) throw new Error("Enter the candidate name.");
    store.candidates.unshift({
      id: nextId("cand"),
      companyId,
      jobId: job.id,
      name,
      email: text(body.email),
      stage: "applied",
      resume: "",
      skills: "",
      score: null,
      scoreNote: "",
    });
    recordAudit(user, "recruitment.candidate", `${name} applied for ${job.title}.`);
  } else if (moduleId === "recruitment" && action === "move_candidate") {
    requireAction(user, moduleId, "edit");
    const row = store.candidates.find((item) => item.id === text(body.id) && item.companyId === companyId);
    const stage = text(body.stage) as Candidate["stage"];
    if (!row || !["applied", "screening", "interview", "offer", "joined", "rejected"].includes(stage)) {
      throw new Error("Candidate or stage is not valid.");
    }
    row.stage = stage;
    recordAudit(user, "recruitment.stage", `${row.name} moved to ${stage}.`);
  } else if (moduleId === "recruitment" && action === "close_job") {
    requireAction(user, moduleId, "edit");
    const job = store.jobs.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!job) throw new Error("Job not found.");
    job.status = "closed";
    recordAudit(user, "recruitment.close", `Closed ${job.title}.`);
  } else if (moduleId === "recruitment" && action === "publish_job") {
    requireAction(user, moduleId, "edit");
    const job = store.jobs.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!job || job.status !== "open") throw new Error("Open job not found.");
    job.published = true;
    job.board = text(body.board) || "Career page";
    recordAudit(user, "recruitment.publish", `Published ${job.title} on ${job.board}.`);
  } else if (moduleId === "recruitment" && action === "parse_resume") {
    requireAction(user, moduleId, "edit");
    const row = store.candidates.find((item) => item.id === text(body.id) && item.companyId === companyId);
    const resume = text(body.resume);
    if (!row) throw new Error("Candidate not found.");
    if (resume.length < 10) throw new Error("Paste the resume text.");
    const email = resume.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
    const skills = ["react", "node", "python", "java", "sql", "testing"].filter((skill) => resume.toLowerCase().includes(skill));
    row.resume = resume.slice(0, 4000);
    if (email) row.email = email.toLowerCase();
    row.skills = skills.join(", ");
    if (row.stage === "applied") row.stage = "screening";
    recordAudit(user, "recruitment.parse", `Parsed the resume for ${row.name}.`);
  } else if (moduleId === "recruitment" && action === "score_candidate") {
    requireAction(user, moduleId, "edit");
    const row = store.candidates.find((item) => item.id === text(body.id) && item.companyId === companyId);
    const score = Math.round(Number(body.score));
    if (!row) throw new Error("Candidate not found.");
    if (score < 1 || score > 5) throw new Error("Score must be from 1 to 5.");
    row.score = score;
    row.scoreNote = text(body.note);
    if (row.stage === "screening" || row.stage === "applied") row.stage = "interview";
    recordAudit(user, "recruitment.score", `${row.name} scored ${score}.`);
  } else if (moduleId === "expenses" && action === "submit") {
    requireAction(user, moduleId, "create");
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a claim amount.");
    const employee = findEmployee(user.employeeId);
    store.expenses.unshift({
      id: nextId("exp"),
      companyId,
      employeeId: user.employeeId,
      employeeName: employee ? personName(employee) : user.name,
      category: text(body.category) || "General",
      amount,
      date: text(body.date) || asOfDate(),
      note: text(body.note),
      status: "pending",
    });
    recordAudit(user, "expenses.submit", `Submitted a ${amount} claim.`);
  } else if (moduleId === "expenses" && (action === "approve" || action === "reject" || action === "pay")) {
    const row = store.expenses.find((item) => item.id === text(body.id));
    if (!row || !inScope(user, moduleId, row.employeeId)) throw new Error("Claim not found.");
    if (action === "pay") {
      requireAction(user, moduleId, "edit");
      if (row.status !== "approved") throw new Error("Only an approved claim can be marked paid.");
      row.status = "paid";
    } else {
      requireAction(user, moduleId, action === "approve" ? "approve" : "reject");
      if (row.employeeId === user.employeeId) throw new Error("You cannot decide your own claim.");
      row.status = action === "approve" ? "approved" : "rejected";
    }
    recordAudit(user, `expenses.${action}`, `${row.employeeName} claim is ${row.status}.`);
  } else if (moduleId === "learning" && action === "add_course") {
    requireAction(user, moduleId, "create");
    const title = text(body.title);
    if (!title) throw new Error("Enter a course title.");
    store.courses.unshift({ id: nextId("course"), companyId, title, hours: Math.max(1, Number(body.hours) || 1) });
    recordAudit(user, "learning.course", `Added ${title}.`);
  } else if (moduleId === "learning" && action === "enroll") {
    requireAction(user, moduleId, "view");
    const course = store.courses.find((item) => item.id === text(body.courseId) && item.companyId === companyId);
    if (!course) throw new Error("Course not found.");
    if (store.enrollments.some((row) => row.courseId === course.id && row.employeeId === user.employeeId)) {
      throw new Error("You are already enrolled in this course.");
    }
    const employee = findEmployee(user.employeeId);
    store.enrollments.unshift({
      id: nextId("enr"),
      companyId,
      courseId: course.id,
      employeeId: user.employeeId,
      employeeName: employee ? personName(employee) : user.name,
      progress: 0,
      status: "in_progress",
    });
    recordAudit(user, "learning.enroll", `Enrolled in ${course.title}.`);
  } else if (moduleId === "learning" && action === "progress") {
    const row = store.enrollments.find((item) => item.id === text(body.id));
    if (!row || (row.employeeId !== user.employeeId && !can(roleIdsOf(user), moduleId, "edit"))) {
      throw new Error("Enrollment not found.");
    }
    row.progress = Math.min(100, Math.max(0, Number(body.progress) || 0));
    row.status = row.progress >= 100 ? "done" : "in_progress";
    recordAudit(user, "learning.progress", `${row.employeeName} is at ${row.progress}%.`);
  } else if (moduleId === "assets" && action === "add_asset") {
    requireItAssetManager(user);
    const name = text(body.name);
    if (!name) throw new Error("Enter an asset name.");
    store.assets.unshift(
      makeAsset({
        companyId,
        tag: text(body.tag) || nextId("tag"),
        name,
        category: text(body.category) || "Equipment",
        status: "spare",
        serial: text(body.serial) || undefined,
        model: text(body.model) || name,
        os: text(body.os) || undefined,
      }),
    );
    recordAudit(user, "assets.add", `Added ${name}.`);
  } else if (moduleId === "assets" && action === "assign") {
    requireItAssetManager(user);
    const asset = store.assets.find((item) => item.id === text(body.id) && item.companyId === companyId);
    const employee = findEmployee(text(body.employeeId));
    if (!asset || !employee || !canAccessEmployee(user, employee.id)) throw new Error("Asset or employee not found.");
    asset.status = "assigned";
    asset.employeeId = employee.id;
    asset.employeeName = personName(employee);
    applyDeviceDetails(asset, body, true);
    recordAudit(user, "assets.assign", `${asset.name} assigned to ${asset.employeeName}.`);
  } else if (moduleId === "assets" && (action === "return" || action === "repair")) {
    requireItAssetManager(user);
    const asset = store.assets.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!asset) throw new Error("Asset not found.");
    if (action === "return") {
      asset.status = "spare";
      asset.employeeId = null;
      asset.employeeName = "";
    } else {
      asset.status = "repair";
    }
    recordAudit(user, `assets.${action}`, `${asset.name} is ${asset.status}.`);
  } else if (moduleId === "assets" && action === "request_update") {
    requireItAssetManager(user);
    const employee = findEmployee(text(body.employeeId));
    if (!employee || !canAccessEmployee(user, employee.id)) throw new Error("Choose an employee in your company.");
    const pending = store.assetUpdates.find(
      (row) => row.employeeId === employee.id && row.status === "pending" && row.companyId === companyId,
    );
    if (pending) throw new Error("This employee already has a pending device update request.");
    const message = text(body.message) || "Please update your assigned device details.";
    store.assetUpdates.unshift({
      id: nextId("asset-upd"),
      companyId,
      employeeId: employee.id,
      employeeName: personName(employee),
      assetId: text(body.assetId) || null,
      message: message.slice(0, 240),
      requestedAt: new Date().toISOString(),
      requestedById: user.id,
      requestedByName: user.name,
      status: "pending",
      completedAt: null,
    });
    recordAudit(user, "assets.request_update", `Asked ${personName(employee)} to update device details.`);
  } else if (moduleId === "assets" && action === "update_device") {
    const asset = store.assets.find((item) => item.id === text(body.id));
    const manage = canManageCompanyAssets(user);
    if (!asset) throw new Error("Asset not found.");
    if (manage) {
      if (asset.companyId !== companyId && !isSuperAdmin(roleIdsOf(user))) throw new Error("Asset not found.");
    } else {
      if (asset.employeeId !== user.employeeId) throw new Error("You can only update your assigned devices.");
      if (!canAccessEmployee(user, asset.employeeId)) throw new Error("Asset not found.");
    }
    applyDeviceDetails(asset, body, manage);
    if (asset.employeeId === user.employeeId) {
      for (const request of store.assetUpdates) {
        if (request.employeeId === user.employeeId && request.status === "pending") {
          request.status = "completed";
          request.completedAt = asset.updatedAt;
        }
      }
    }
    recordAudit(user, "assets.update_device", `${user.name} updated ${asset.name}.`);
  } else if (moduleId === "helpdesk" && action === "raise") {
    requireAction(user, moduleId, "create");
    const subject = text(body.subject);
    if (!subject) throw new Error("Enter a ticket subject.");
    const employee = findEmployee(user.employeeId);
    store.tickets.unshift({
      id: nextId("tkt"),
      companyId,
      employeeId: user.employeeId,
      employeeName: employee ? personName(employee) : user.name,
      subject,
      detail: text(body.detail),
      priority: body.priority === "high" || body.priority === "low" ? body.priority : "normal",
      status: "open",
      createdAt: new Date().toISOString(),
      replies: [],
    });
    recordAudit(user, "helpdesk.raise", subject);
  } else if (moduleId === "helpdesk" && action === "reply") {
    const row = store.tickets.find((item) => item.id === text(body.id));
    if (!row || !inScope(user, moduleId, row.employeeId)) throw new Error("Ticket not found.");
    const reply = text(body.text);
    if (!reply) throw new Error("Enter a reply.");
    row.replies.push({ by: user.name, text: reply, at: new Date().toISOString() });
    if (row.status === "open" && can(roleIdsOf(user), moduleId, "edit")) row.status = "in_progress";
    recordAudit(user, "helpdesk.reply", `Reply added on ${row.subject}.`);
  } else if (moduleId === "helpdesk" && action === "status") {
    requireAction(user, moduleId, "edit");
    const row = store.tickets.find((item) => item.id === text(body.id) && item.companyId === companyId);
    const status = text(body.status) as Ticket["status"];
    if (!row || !["open", "in_progress", "closed"].includes(status)) throw new Error("Ticket not found.");
    row.status = status;
    recordAudit(user, "helpdesk.status", `${row.subject} is ${status}.`);
  } else if (moduleId === "compliance" && action === "file") {
    if (!can(roleIdsOf(user), moduleId, "edit") && !can(roleIdsOf(user), moduleId, "configure")) {
      throw new Error("You cannot file this statutory record.");
    }
    const row = store.compliance.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row) throw new Error("Compliance item not found.");
    row.status = "filed";
    recordAudit(user, "compliance.file", `${row.code} filed for ${row.period}.`);
  } else if (moduleId === "workflows" && action === "toggle") {
    requireAction(user, moduleId, "configure");
    const row = store.workflows.find((item) => item.id === text(body.id) && item.companyId === companyId);
    if (!row) throw new Error("Workflow not found.");
    row.active = !row.active;
    recordAudit(user, "workflows.toggle", `${row.name} is ${row.active ? "active" : "paused"}.`);
  } else {
    throw new Error("Unknown module action.");
  }

  return modulePayload(user, moduleId);
}

export function listModuleTickets() {
  ensureModuleSeed();
  for (const ticket of store.tickets) {
    if (!ticket.createdAt) ticket.createdAt = `${asOfDate()}T09:00:00.000Z`;
  }
  return store.tickets;
}

export function listModuleExpenses() {
  ensureModuleSeed();
  return store.expenses;
}

export function listModuleOnboarding() {
  ensureModuleSeed();
  return store.onboarding;
}

export function listModuleAssetUpdates() {
  ensureModuleSeed();
  return store.assetUpdates;
}

export function snapshotModules() {
  ensureModuleSeed();
  return structuredClone(store);
}

export function restoreModules(snapshot: Partial<ModuleStore> | undefined) {
  if (!snapshot) {
    store = emptyStore();
    ensureModuleSeed();
    return;
  }
  store = {
    ...emptyStore(),
    ...structuredClone(snapshot),
    seq: snapshot.seq ?? 1,
    assetUpdates: snapshot.assetUpdates ? structuredClone(snapshot.assetUpdates) : [],
  };
  ensureModuleSeed();
}
