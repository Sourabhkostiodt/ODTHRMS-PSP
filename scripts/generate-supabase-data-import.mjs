import { DatabaseSync } from "node:sqlite";

const databasePath = process.env.HRMS_SQLITE_PATH ?? "data/hrms.sqlite";
const sqlite = new DatabaseSync(databasePath, { readOnly: true });
const snapshots = Object.fromEntries(
  sqlite.prepare("select name, payload from collections").all().map(({ name, payload }) => [name, JSON.parse(payload)]),
);
sqlite.close();

const quote = (value) => value == null ? "null" : `'${String(value).replaceAll("'", "''")}'`;
const json = (value) => `${quote(JSON.stringify(value ?? null))}::jsonb`;
const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? String(Number(value)) : String(fallback);
const date = (value) => {
  const normalized = value == null ? "" : String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? quote(normalized) : "null";
};
const timestamp = (value, workDate) => {
  if (!value) return "null";
  const raw = String(value);
  const normalized = /^\d{2}:\d{2}(:\d{2})?$/.test(raw)
    ? `${String(workDate).slice(0, 10)}T${raw.length === 5 ? `${raw}:00` : raw}Z`
    : raw;
  return `${quote(normalized)}::timestamptz`;
};
const slug = (value) => String(value ?? "unknown").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const status = (value, allowed, fallback) => {
  const normalized = String(value ?? "").toLowerCase();
  return allowed.includes(normalized) ? normalized : fallback;
};
const insert = (table, columns, rows, conflict = "on conflict do nothing") => {
  if (!rows.length) return "";
  return `insert into public.${table} (${columns.join(", ")}) values\n${rows.map((row) => `(${row.join(", ")})`).join(",\n")}\n${conflict};`;
};

const hr = snapshots.hr ?? {};
const companyRows = Array.isArray(snapshots.companies)
  ? snapshots.companies
  : snapshots.companies?.rows ?? [];
const companyById = new Map(companyRows.map((company) => [company.id, company]));
const employeeRows = hr.employees ?? [];
const employeeById = new Map(employeeRows.map((employee) => [employee.id, employee]));
const accounts = [...(hr.demoAccounts ?? []), ...(snapshots.extraAccounts ?? [])];
const accountById = new Map(accounts.map((account) => [account.id, account]));
const defaultCompanyId = companyRows[0]?.id;
const sql = ["begin;", "set constraints all deferred;"];

sql.push(insert("companies", ["id", "slug", "legal_name", "short_name", "portal_title", "email_domain", "hq_location", "gst_number", "billing_cycle", "status"], companyRows.map((company) => [
  quote(company.id), quote(company.slug), quote(company.legalName), quote(company.shortName), quote(company.hubName), quote(company.domain), quote(company.location), quote(company.gstNumber), quote(status(company.billingCycle, ["monthly", "quarterly", "yearly"], "monthly")), quote(status(company.status, ["trial", "active", "suspended", "archived"], "trial")),
]), "on conflict (id) do update set slug = excluded.slug, legal_name = excluded.legal_name, short_name = excluded.short_name, portal_title = excluded.portal_title, email_domain = excluded.email_domain, hq_location = excluded.hq_location, gst_number = excluded.gst_number, billing_cycle = excluded.billing_cycle, status = excluded.status"));

sql.push(insert("employees", ["id", "company_id", "employee_code", "email", "phone", "first_name", "last_name", "department", "designation", "manager_id", "location", "employment_status", "date_of_joining", "date_of_birth", "compensation", "profile"], employeeRows.map((employee) => [
  quote(employee.id), quote(employee.companyId), quote(employee.employeeCode), quote(employee.email), quote(employee.phone), quote(employee.firstName), quote(employee.lastName), quote(employee.department), quote(employee.designation), "null", quote(employee.location), quote(employee.status ?? "active"), date(employee.joinDate), date(employee.dateOfBirth), json(employee.compensation), json(employee),
]), "on conflict (id) do update set company_id = excluded.company_id, employee_code = excluded.employee_code, email = excluded.email, phone = excluded.phone, first_name = excluded.first_name, last_name = excluded.last_name, department = excluded.department, designation = excluded.designation, location = excluded.location, employment_status = excluded.employment_status, date_of_joining = excluded.date_of_joining, date_of_birth = excluded.date_of_birth, compensation = excluded.compensation, profile = excluded.profile"));

const managerRows = employeeRows.filter((employee) => employee.managerId && employeeById.has(employee.managerId));
if (managerRows.length) {
  sql.push(`update public.employees employee set manager_id = managers.manager_id from (values\n${managerRows.map((employee) => `(${quote(employee.id)}, ${quote(employee.managerId)})`).join(",\n")}\n) as managers(employee_id, manager_id) where employee.id = managers.employee_id;`);
}

sql.push(insert("user_accounts", ["id", "company_id", "employee_id", "email", "full_name", "phone", "is_active", "metadata"], accounts.map((account) => [
  quote(account.id), quote(account.companyId), quote(account.employeeId), quote(account.email), quote(account.name ?? account.fullName ?? account.email), quote(account.phone), "true", json(account),
]), "on conflict (id) do update set company_id = excluded.company_id, employee_id = excluded.employee_id, email = excluded.email, full_name = excluded.full_name, phone = excluded.phone, is_active = excluded.is_active, metadata = excluded.metadata"));

const roleRows = accounts.flatMap((account) => [...new Set([...(account.roles ?? []), ...(account.role ? [account.role] : [])])].map((roleId) => [
  quote(account.id), quote(account.companyId), quote(roleId),
]));
sql.push(insert("user_roles", ["account_id", "company_id", "role_id"], roleRows));

const leaveBalanceEntries = Object.entries(hr.leaveBalancesByEmployee ?? {});
const leaveTypeMap = new Map();
for (const [employeeId, balances] of leaveBalanceEntries) {
  const employee = employeeById.get(employeeId);
  if (!employee) continue;
  for (const balance of balances) {
    const key = `${employee.companyId}\u0000${balance.type}`;
    const current = leaveTypeMap.get(key) ?? { companyId: employee.companyId, name: balance.type, allowance: 0 };
    current.allowance = Math.max(current.allowance, Number(balance.entitled) || 0);
    leaveTypeMap.set(key, current);
  }
}
for (const request of hr.leaveRequests ?? []) {
  const employee = employeeById.get(request.employeeId);
  if (!employee || !request.type) continue;
  const key = `${employee.companyId}\u0000${request.type}`;
  if (!leaveTypeMap.has(key)) {
    leaveTypeMap.set(key, { companyId: employee.companyId, name: request.type, allowance: 0 });
  }
}
const leaveTypes = [...leaveTypeMap.values()];
const leaveTypeId = (companyId, name) => `${companyId}:leave:${slug(name)}`;
sql.push(insert("leave_types", ["id", "company_id", "name", "annual_allowance"], leaveTypes.map((type) => [
  quote(leaveTypeId(type.companyId, type.name)), quote(type.companyId), quote(type.name), number(type.allowance),
]), "on conflict (id) do update set name = excluded.name, annual_allowance = excluded.annual_allowance"));
const currentYear = new Date().getFullYear();
sql.push(insert("leave_balances", ["id", "company_id", "employee_id", "leave_type_id", "year", "entitled", "used", "pending"], leaveBalanceEntries.flatMap(([employeeId, balances]) => {
  const employee = employeeById.get(employeeId);
  if (!employee) return [];
  return balances.map((balance) => [
    quote(`${employeeId}:leave:${slug(balance.type)}:${currentYear}`), quote(employee.companyId), quote(employeeId), quote(leaveTypeId(employee.companyId, balance.type)), String(currentYear), number(balance.entitled), number(balance.used), "0",
  ]);
}), "on conflict (id) do update set entitled = excluded.entitled, used = excluded.used, pending = excluded.pending"));

const leaveRequests = hr.leaveRequests ?? [];
sql.push(insert("leave_requests", ["id", "company_id", "employee_id", "leave_type_id", "from_date", "to_date", "days", "status", "reason", "review_note", "created_at"], leaveRequests.flatMap((request) => {
  const employee = employeeById.get(request.employeeId);
  if (!employee) return [];
  return [[quote(request.id), quote(employee.companyId), quote(employee.id), quote(leaveTypeId(employee.companyId, request.type)), date(request.from), date(request.to), number(request.days), quote(status(request.status, ["pending", "approved", "rejected", "cancelled"], "pending")), quote(request.reason ?? ""), quote(request.approverComment ?? ""), request.submittedAt ? `${quote(request.submittedAt)}::timestamptz` : "now()"]];
}), "on conflict (id) do update set status = excluded.status, reason = excluded.reason, review_note = excluded.review_note"));

const holidayRows = (hr.holidays ?? []).flatMap((holiday) => companyRows.map((company) => [
  quote(`${company.id}:${holiday.id}`), quote(company.id), date(holiday.date), quote(holiday.name), quote(holiday.type), quote(holiday.location),
]));
sql.push(insert("holidays", ["id", "company_id", "holiday_date", "name", "holiday_type", "location"], holidayRows));

sql.push(insert("attendance_requests", ["id", "company_id", "employee_id", "work_date", "request_type", "requested_check_in", "requested_check_out", "reason", "status", "created_at"], (hr.attendanceRequests ?? []).flatMap((request) => {
  const employee = employeeById.get(request.employeeId);
  if (!employee) return [];
  return [[quote(request.id), quote(employee.companyId), quote(employee.id), date(request.date), quote(request.kind), timestamp(request.requestedIn, request.date), timestamp(request.requestedOut, request.date), quote(request.note ?? ""), quote(status(request.status, ["pending", "approved", "rejected", "cancelled"], "pending")), request.submittedAt ? timestamp(request.submittedAt) : "now()"]];
})));

const documentRows = snapshots.documents?.rows ?? [];
sql.push(insert("documents", ["id", "company_id", "employee_id", "document_type", "title", "review_status", "metadata", "created_at"], documentRows.flatMap((document) => {
  const employee = employeeById.get(document.employeeId);
  if (!employee) return [];
  return [[quote(document.id), quote(employee.companyId), quote(employee.id), quote(document.category), quote(document.title), quote(document.status ?? "pending"), json(document), document.uploadedAt ? `${quote(document.uploadedAt)}::timestamptz` : "now()"]];
}), "on conflict (id) do update set review_status = excluded.review_status, metadata = excluded.metadata"));

const notes = snapshots.notes ?? [];
sql.push(insert("board_notes", ["id", "company_id", "title", "body", "note_type", "payload", "created_at"], notes.map((note) => [quote(note.id), quote(defaultCompanyId), quote(note.title ?? "Team note"), quote(note.body ?? ""), quote(note.type ?? "general"), json(note), note.createdAt ? `${quote(note.createdAt)}::timestamptz` : "now()"]), "on conflict (id) do update set body = excluded.body, payload = excluded.payload"));

const performance = snapshots.performance ?? {};
sql.push(insert("performance_goals", ["id", "company_id", "employee_id", "title", "description", "status", "progress", "payload"], (performance.kras ?? []).flatMap((goal) => {
  const employee = employeeById.get(goal.employeeId);
  return employee ? [[quote(goal.id), quote(employee.companyId), quote(employee.id), quote(goal.title), quote(goal.description ?? ""), quote(goal.status ?? "active"), number(goal.progress), json(goal)]] : [];
}), "on conflict (id) do update set title = excluded.title, description = excluded.description, status = excluded.status, progress = excluded.progress, payload = excluded.payload"));
sql.push(insert("performance_meetings", ["id", "company_id", "employee_id", "meeting_at", "status", "payload"], (performance.meetings ?? []).flatMap((meeting) => {
  const employee = employeeById.get(meeting.participantId);
  return employee ? [[quote(meeting.id), quote(employee.companyId), quote(employee.id), meeting.scheduledAt ? `${quote(meeting.scheduledAt)}::timestamptz` : "null", quote(meeting.status ?? "scheduled"), json(meeting)]] : [];
}), "on conflict (id) do update set meeting_at = excluded.meeting_at, status = excluded.status, payload = excluded.payload"));
sql.push(insert("performance_action_items", ["id", "company_id", "employee_id", "meeting_id", "title", "status", "due_date", "payload"], (performance.actionItems ?? []).flatMap((item) => {
  const employee = employeeById.get(item.ownerId) ?? employeeById.get(accountById.get(item.ownerId)?.employeeId);
  return employee ? [[quote(item.id), quote(employee.companyId), quote(employee.id), quote(item.meetingId), quote(item.title), item.done ? quote("done") : quote("open"), date(item.dueDate), json(item)]] : [];
}), "on conflict (id) do update set title = excluded.title, status = excluded.status, due_date = excluded.due_date, payload = excluded.payload"));
sql.push(insert("employee_skills", ["id", "company_id", "employee_id", "skill_name", "level", "payload"], (performance.skills ?? []).flatMap((skill) => {
  const employee = employeeById.get(skill.employeeId);
  return employee ? [[quote(skill.id), quote(employee.companyId), quote(employee.id), quote(skill.name), quote(String(skill.rating ?? "")), json(skill)]] : [];
}), "on conflict (id) do update set level = excluded.level, payload = excluded.payload"));
sql.push(insert("growth_plans", ["id", "company_id", "employee_id", "title", "status", "payload"], (performance.growthPlans ?? []).flatMap((plan) => {
  const employee = employeeById.get(plan.employeeId);
  return employee ? [[quote(plan.id), quote(employee.companyId), quote(employee.id), quote(plan.title), quote(plan.status ?? "active"), json(plan)]] : [];
}), "on conflict (id) do update set status = excluded.status, payload = excluded.payload"));
sql.push(insert("achievements", ["id", "company_id", "employee_id", "title", "achieved_on", "payload"], (performance.achievements ?? []).flatMap((item) => {
  const employee = employeeById.get(item.employeeId);
  return employee ? [[quote(item.id), quote(employee.companyId), quote(employee.id), quote(item.title), date(item.earnedAt), json(item)]] : [];
}), "on conflict (id) do update set title = excluded.title, achieved_on = excluded.achieved_on, payload = excluded.payload"));

const praises = snapshots.praises?.rows ?? [];
sql.push(insert("praise_posts", ["id", "company_id", "recipient_employee_id", "message", "category", "payload", "created_at"], praises.map((post) => [quote(post.id), quote(employeeById.get(post.toId)?.companyId ?? defaultCompanyId), quote(employeeById.has(post.toId) ? post.toId : null), quote(post.body), quote(post.kind ?? "recognition"), json(post), post.createdAt ? `${quote(post.createdAt)}::timestamptz` : "now()"]), "on conflict (id) do update set message = excluded.message, payload = excluded.payload"));

const settingRows = Object.entries(snapshots.displaySettings ?? {}).flatMap(([key, value]) => companyRows.map((company) => [quote(company.id), quote(key), json(value)]));
sql.push(insert("display_settings", ["company_id", "setting_key", "setting_value"], settingRows, "on conflict (company_id, setting_key) do update set setting_value = excluded.setting_value"));
sql.push(insert("platform_settings", ["company_id", "setting_key", "setting_value"], Object.entries(snapshots.platform?.settings ?? {}).map(([key, value]) => ["null", quote(key), json(value)])));
const serviceRows = (snapshots.platform?.serviceState ?? []).flatMap((entry) => Object.entries(entry.services ?? {}).map(([serviceId, enabled]) => [quote(entry.companyId), quote(serviceId), enabled ? "true" : "false"]));
sql.push(insert("platform_services", ["company_id", "service_id", "enabled"], serviceRows));

const auditRows = (snapshots.platform?.auditLog ?? []).map((event) => ["gen_random_uuid()", "null", "null", quote(event.action ?? "legacy"), quote(event.target), quote(event.target), json(event), event.at ? `${quote(event.at)}::timestamptz` : "now()"]);
sql.push(insert("audit_events", ["id", "company_id", "actor_id", "event_type", "target_type", "target_id", "details", "created_at"], auditRows));

// Keep every original snapshot intact in an RLS-protected archive table while
// normalized domain records are migrated and API routes are being switched over.
const archiveRows = Object.entries(snapshots).map(([name, payload]) => [quote(`legacy-snapshot:${name}`), "null", quote(`legacy_snapshot:${name}`), json(payload)]);
sql.push(insert("app_data", ["id", "company_id", "data_type", "payload"], archiveRows, "on conflict (id) do update set data_type = excluded.data_type, payload = excluded.payload, updated_at = now()"));
sql.push("commit;");

process.stdout.write(sql.filter(Boolean).join("\n\n"));
