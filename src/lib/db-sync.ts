import {
  DATABASE_PATH,
  getDatabase,
  readCollection,
  readMeta,
  replaceTable,
  writeCollection,
  writeMeta,
} from "@/lib/db";
import { restoreHrData, rewriteRetiredAccountRoles, snapshotHrData } from "@/lib/data";
import {
  DEFAULT_COMPANY_ID,
  restoreCompanies,
  snapshotCompanies,
  type TenantCompany,
} from "@/lib/companies";
import { ALL_ROLE_DEFINITIONS, RETIRED_ROLE_MAP } from "@/lib/permissions/catalog";
import {
  restoreDisplaySettings,
  snapshotDisplaySettings,
  type DisplaySettings,
} from "@/lib/display-settings";
import {
  restoreUserThemes,
  snapshotUserThemes,
  type ThemeMode,
} from "@/lib/user-theme";
import { restoreDocuments, snapshotDocuments } from "@/lib/documents";
import { restoreNotes, snapshotNotes, type BoardNote } from "@/lib/board";
import { restorePraises, snapshotPraises } from "@/lib/praise";
import {
  restoreNotificationReads,
  snapshotNotificationReads,
} from "@/lib/notifications";
import { restorePlatform, snapshotPlatform } from "@/lib/platform";
import { restorePerformance, snapshotPerformance } from "@/lib/performance";
import { restoreModules, snapshotModules } from "@/lib/modules";
import { restoreWorkplace, snapshotWorkplace } from "@/lib/workplace";
import { rebuildPayslips } from "@/lib/payroll";
import {
  restoreSalaryStructures,
  snapshotSalaryStructures,
  type SalaryStructuresSnapshot,
} from "@/lib/salary-structures";
import {
  restorePayrollRuns,
  snapshotPayrollRuns,
  type PayrollRunsSnapshot,
} from "@/lib/payroll-runs";
import {
  listManagedAccounts,
  repairManagedAccountLinks,
  restoreExtraAccounts,
  snapshotExtraAccounts,
} from "@/lib/users";
import type { AuthUser } from "@/lib/types";
import type { PoolClient } from "pg";
import { query, withTransaction } from "@/lib/postgres";

const SCHEMA_VERSION = "1";

let hydrated = false;
let hydration: Promise<void> | null = null;
let persistPromise: Promise<void> = Promise.resolve();

type SnapshotSet = {
  hr: ReturnType<typeof snapshotHrData>;
  extraAccounts: AuthUser[];
  companies: TenantCompany[];
  displaySettings: DisplaySettings;
  userThemes: Record<string, ThemeMode>;
  documents: ReturnType<typeof snapshotDocuments>;
  notes: BoardNote[];
  praises: ReturnType<typeof snapshotPraises>;
  notificationReads: ReturnType<typeof snapshotNotificationReads>;
  platform: ReturnType<typeof snapshotPlatform>;
  performance: ReturnType<typeof snapshotPerformance>;
  payrollRuns: PayrollRunsSnapshot;
  salaryStructures: SalaryStructuresSnapshot;
  modules: ReturnType<typeof snapshotModules>;
  workplace: ReturnType<typeof snapshotWorkplace>;
};

function snapshots(): SnapshotSet {
  return {
    hr: snapshotHrData(),
    extraAccounts: snapshotExtraAccounts(),
    companies: snapshotCompanies(),
    displaySettings: snapshotDisplaySettings(),
    userThemes: snapshotUserThemes(),
    documents: snapshotDocuments(),
    notes: snapshotNotes(),
    praises: snapshotPraises(),
    notificationReads: snapshotNotificationReads(),
    platform: snapshotPlatform(),
    performance: snapshotPerformance(),
    payrollRuns: snapshotPayrollRuns(),
    salaryStructures: snapshotSalaryStructures(),
    modules: snapshotModules(),
    workplace: snapshotWorkplace(),
  };
}

function restoreSnapshots(data: Partial<SnapshotSet>) {
  if (data.hr) restoreHrData(data.hr);
  if (data.extraAccounts) restoreExtraAccounts(data.extraAccounts);
  rewriteRetiredAccountRoles();
  if (data.companies) restoreCompanies(data.companies);
  if (data.displaySettings) restoreDisplaySettings(data.displaySettings);
  if (data.userThemes) restoreUserThemes(data.userThemes);
  if (data.documents) restoreDocuments(data.documents);
  if (data.notes) restoreNotes(data.notes);
  if (data.praises) restorePraises(data.praises);
  if (data.notificationReads) {
    restoreNotificationReads(data.notificationReads.map(([userId, ids]) => [userId, [...ids]]));
  }
  if (data.platform) restorePlatform(data.platform);
  if (data.performance) restorePerformance(data.performance);
  if (data.payrollRuns) restorePayrollRuns(data.payrollRuns);
  if (data.salaryStructures) restoreSalaryStructures(data.salaryStructures);
  if (data.modules) restoreModules(data.modules);
  if (data.workplace) restoreWorkplace(data.workplace);
  // Older logins shared their creator's employee record; give each its own.
  repairManagedAccountLinks();
  // Payslips are derived from employees and approved salary structures.
  rebuildPayslips();
}

const SNAPSHOT_FILTER = "data_type like 'hrms_snapshot:%' or data_type like 'legacy_snapshot:%'";

// Postgres bookkeeping for this server copy, mirroring the SQLite behaviour below.
const lastPostgres = new Map<string, string>();
let lastPostgresStamp: string | null = null;
let postgresNeedsUpgrade = false;

async function postgresStamp(run: (sql: string) => Promise<{ rows: { stamp: string | null }[] }>) {
  const result = await run(
    `select max(updated_at)::text as stamp from public.app_data where ${SNAPSHOT_FILTER}`,
  );
  return result.rows[0]?.stamp ?? null;
}

async function hydrateFromPostgres() {
  const result = await query<{ id: string; data_type: string; payload: unknown; stamp: string }>(
    `select id, data_type, payload, (max(updated_at) over ())::text as stamp from public.app_data
     where ${SNAPSHOT_FILTER}
     order by case when data_type like 'hrms_snapshot:%' then 0 else 1 end`,
  );
  if (!result.rows.length) return false;

  const data: Partial<SnapshotSet> = {};
  for (const row of result.rows) {
    const snapshotName = row.id.replace(/^(?:hrms|legacy)-snapshot:/, "");
    if (snapshotName in data) continue;
    (data as Record<string, unknown>)[snapshotName] = row.payload;
  }
  restoreSnapshots(data);

  lastPostgres.clear();
  for (const [name, payload] of Object.entries(snapshots())) {
    lastPostgres.set(name, JSON.stringify(payload));
  }
  lastPostgresStamp = result.rows[0].stamp;
  postgresNeedsUpgrade = !result.rows.some((row) => row.data_type.startsWith("hrms_snapshot:"));
  return true;
}

async function refreshFromPostgresIfChanged() {
  await persistPromise.catch(() => undefined);
  const stamp = await postgresStamp((sql) => query(sql));
  if (stamp && stamp !== lastPostgresStamp) await hydrateFromPostgres();
}

function isoDate(value: unknown): string | null {
  const text = typeof value === "string" ? value.slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(text) ? text : null;
}

function isoTime(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

function uniqueBy<T>(rows: T[], key: (row: T) => string): T[] {
  return [...new Map(rows.map((row) => [key(row), row])).values()];
}

/** Run a mirror step without letting it discard the saved snapshots. */
async function mirrorStep(client: PoolClient, label: string, step: () => Promise<void>) {
  await client.query("savepoint mirror_step");
  try {
    await step();
    await client.query("release savepoint mirror_step");
  } catch (error) {
    await client.query("rollback to savepoint mirror_step");
    console.error(`Postgres ${label} mirror failed; app data is still saved in app_data.`, error);
  }
}

async function persistToPostgres(force = false) {
  const state = snapshots();
  const accounts = listManagedAccounts();
  const entries = Object.entries(state).map(([name, payload]) => [name, JSON.stringify(payload)] as const);
  const changed = force ? entries : entries.filter(([name, text]) => lastPostgres.get(name) !== text);
  if (!changed.length) return;

  const updatedAt = new Date().toISOString();
  const stamp = await withTransaction(async (client) => {
    await client.query(
      `insert into public.app_data (id, data_type, payload, updated_at)
       select id, data_type, payload, $2::timestamptz
       from jsonb_to_recordset($1::jsonb) as x(id text, data_type text, payload jsonb)
       on conflict (id) do update set payload = excluded.payload,
         data_type = excluded.data_type, updated_at = excluded.updated_at`,
      [
        `[${changed.map(([name, text]) => `{"id":"hrms-snapshot:${name}","data_type":"hrms_snapshot:${name}","payload":${text}}`).join(",")}]`,
        updatedAt,
      ],
    );

    await mirrorStep(client, "identity", () => mirrorIdentity(client, state, accounts));
    await mirrorStep(client, "records", () => mirrorRecords(client, state, updatedAt));
    return postgresStamp((sql) => client.query(sql));
  });

  for (const [name, text] of changed) lastPostgres.set(name, text);
  lastPostgresStamp = stamp;
  postgresNeedsUpgrade = false;
}

async function mirrorIdentity(client: PoolClient, state: SnapshotSet, accounts: AuthUser[]) {
  const companyIds = new Set(state.companies.map((company) => company.id));
  const companyOf = (id: string | null | undefined) =>
    id && companyIds.has(id) ? id : DEFAULT_COMPANY_ID;

  await client.query(
    `insert into public.companies (id, slug, legal_name, short_name, portal_title, email_domain, hq_location, gst_number, billing_cycle, status)
     select id, slug, legal_name, short_name, portal_title, email_domain, hq_location, gst_number, billing_cycle, status
     from jsonb_to_recordset($1::jsonb) as x(id text, slug text, legal_name text, short_name text, portal_title text, email_domain text, hq_location text, gst_number text, billing_cycle text, status text)
     on conflict (id) do update set slug = excluded.slug, legal_name = excluded.legal_name, short_name = excluded.short_name,
       portal_title = excluded.portal_title, email_domain = excluded.email_domain, hq_location = excluded.hq_location,
       gst_number = excluded.gst_number, billing_cycle = excluded.billing_cycle, status = excluded.status, updated_at = now()`,
    [JSON.stringify(state.companies.map((row) => ({
      id: row.id, slug: row.slug, legal_name: row.legalName, short_name: row.shortName,
      portal_title: row.hubName ?? "", email_domain: row.domain, hq_location: row.location,
      gst_number: row.gstNumber, billing_cycle: row.billingCycle ?? "monthly", status: row.status ?? "trial",
    })))],
  );

  await client.query(
    `insert into public.employees (id, company_id, employee_code, email, phone, first_name, last_name, department, designation, manager_id, location, employment_status, date_of_joining, date_of_birth, compensation, profile)
     select id, company_id, employee_code, email, phone, first_name, last_name, department, designation, manager_id, location, employment_status,
       nullif(date_of_joining, '')::date, nullif(date_of_birth, '')::date, compensation, profile
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_code text, email text, phone text, first_name text, last_name text, department text, designation text, manager_id text, location text, employment_status text, date_of_joining text, date_of_birth text, compensation jsonb, profile jsonb)
     on conflict (id) do update set company_id = excluded.company_id, employee_code = excluded.employee_code, email = excluded.email,
       phone = excluded.phone, first_name = excluded.first_name, last_name = excluded.last_name, department = excluded.department,
       designation = excluded.designation, location = excluded.location,
       employment_status = excluded.employment_status, date_of_joining = excluded.date_of_joining,
       date_of_birth = excluded.date_of_birth, compensation = excluded.compensation, profile = excluded.profile, updated_at = now()`,
    [JSON.stringify(state.hr.employees.map((row) => ({
      id: row.id, company_id: companyOf(row.companyId), employee_code: row.employeeCode,
      email: row.email, phone: row.phone, first_name: row.firstName, last_name: row.lastName ?? "",
      department: row.department, designation: row.designation, manager_id: null, location: row.location,
      employment_status: row.status ?? "active",
      date_of_joining: isoDate(row.joinDate), date_of_birth: isoDate(row.dateOfBirth),
      compensation: row.compensation ?? {}, profile: row,
    })))],
  );

  const employeeIds = new Set(state.hr.employees.map((row) => row.id));
  await client.query(
    `update public.employees employee set manager_id = managers.manager_id
     from jsonb_to_recordset($1::jsonb) as managers(employee_id text, manager_id text)
     where employee.id = managers.employee_id`,
    [JSON.stringify(state.hr.employees.map((row) => ({
      employee_id: row.id,
      manager_id: row.managerId && employeeIds.has(row.managerId) ? row.managerId : null,
    })))],
  );

  await client.query(
    `insert into public.user_accounts (id, company_id, employee_id, email, full_name, phone, is_active, metadata)
     select id, company_id, employee_id, email, full_name, phone, is_active, metadata
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, email text, full_name text, phone text, is_active boolean, metadata jsonb)
     on conflict (id) do update set company_id = excluded.company_id, employee_id = excluded.employee_id,
       email = excluded.email, full_name = excluded.full_name, phone = excluded.phone, is_active = excluded.is_active,
       metadata = excluded.metadata, updated_at = now()`,
    [JSON.stringify(accounts.map((account) => ({
      id: account.id, company_id: companyOf(account.companyId),
      employee_id: employeeIds.has(account.employeeId) ? account.employeeId : null, email: account.email,
      full_name: account.name, phone: account.phone, is_active: true, metadata: account,
    })))],
  );

  await client.query(
    `insert into public.roles (id, name, description, category, rank, is_system)
     select id, name, description, category, rank, is_system
     from jsonb_to_recordset($1::jsonb) as x(id text, name text, description text, category text, rank integer, is_system boolean)
     on conflict do nothing`,
    [JSON.stringify(ALL_ROLE_DEFINITIONS.map((role) => ({
      id: role.id, name: role.label, description: role.blurb ?? "", category: role.category,
      rank: role.rank, is_system: role.category === "system",
    })))],
  );

  if (accounts.length) {
    const accountIds = accounts.map((account) => account.id);
    await client.query("delete from public.user_roles where account_id = any($1::text[])", [accountIds]);
    const assignments = accounts.flatMap((account) => [...new Set(account.roles?.length ? account.roles : [account.role])].map((roleId) => ({
      account_id: account.id, company_id: companyOf(account.companyId), role_id: roleId,
    })));
    await client.query(
      `insert into public.user_roles (account_id, company_id, role_id)
       select account_id, company_id, role_id
       from jsonb_to_recordset($1::jsonb) as x(account_id text, company_id text, role_id text)`,
      [JSON.stringify(assignments)],
    );
  }
  await client.query("delete from public.roles where id = any($1::text[])", [Object.keys(RETIRED_ROLE_MAP)]);

  await client.query(
    `update public.profiles profile set company_id = account.company_id, employee_id = account.employee_id,
       display_name = account.full_name, phone = account.phone, updated_at = now()
     from public.user_accounts account
     where profile.account_id = account.id`,
  );
}

async function mirrorRecords(client: PoolClient, state: SnapshotSet, updatedAt: string) {
  const companyIds = new Set(state.companies.map((company) => company.id));
  const employeeById = new Map(state.hr.employees.map((employee) => [
    employee.id,
    { ...employee, companyId: companyIds.has(employee.companyId) ? employee.companyId : DEFAULT_COMPANY_ID },
  ]));
  const leaveTypes = new Map<string, { id: string; company_id: string; name: string; annual_allowance: number }>();
  for (const [employeeId, balances] of Object.entries(state.hr.leaveBalancesByEmployee)) {
    const employee = employeeById.get(employeeId);
    if (!employee) continue;
    for (const balance of balances) {
      const id = `${employee.companyId}:leave:${balance.type.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      const existing = leaveTypes.get(id);
      leaveTypes.set(id, {
        id, company_id: employee.companyId, name: balance.type,
        annual_allowance: Math.max(existing?.annual_allowance ?? 0, balance.entitled),
      });
    }
  }
  for (const request of state.hr.leaveRequests) {
    const employee = employeeById.get(request.employeeId);
    if (!employee) continue;
    const id = `${employee.companyId}:leave:${request.type.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    if (!leaveTypes.has(id)) leaveTypes.set(id, { id, company_id: employee.companyId, name: request.type, annual_allowance: 0 });
  }
  await client.query(
    `insert into public.leave_types (id, company_id, name, annual_allowance)
     select id, company_id, name, annual_allowance
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, name text, annual_allowance numeric)
     on conflict (id) do update set name = excluded.name, annual_allowance = excluded.annual_allowance`,
    [JSON.stringify([...leaveTypes.values()])],
  );

  const leaveRequests = state.hr.leaveRequests.flatMap((request) => {
    const employee = employeeById.get(request.employeeId);
    const from = isoDate(request.from);
    const to = isoDate(request.to);
    if (!employee || !from || !to || to < from) return [];
    const leaveTypeId = `${employee.companyId}:leave:${request.type.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return [{
      id: request.id, company_id: employee.companyId, employee_id: employee.id, leave_type_id: leaveTypeId,
      from_date: from, to_date: to, days: Number(request.days) || 0, status: request.status,
      reason: request.reason ?? "", review_note: request.approverComment ?? "",
      created_at: isoTime(request.submittedAt, updatedAt),
    }];
  });
  await client.query(
    `insert into public.leave_requests (id, company_id, employee_id, leave_type_id, from_date, to_date, days, status, reason, review_note, created_at)
     select id, company_id, employee_id, leave_type_id, from_date::date, to_date::date, days, status, reason, review_note, created_at::timestamptz
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, leave_type_id text, from_date text, to_date text, days numeric, status text, reason text, review_note text, created_at text)
     on conflict (id) do update set status = excluded.status, reason = excluded.reason, review_note = excluded.review_note,
       from_date = excluded.from_date, to_date = excluded.to_date, days = excluded.days`,
    [JSON.stringify(leaveRequests)],
  );

  const holidays = uniqueBy(state.hr.holidays.flatMap((holiday) => {
    const date = isoDate(holiday.date);
    if (!date) return [];
    const companies = holiday.companyId
      ? state.companies.filter((company) => company.id === holiday.companyId)
      : state.companies;
    return companies.map((company) => ({
      id: `${company.id}:${holiday.id}`, company_id: company.id, holiday_date: date,
      name: holiday.name, holiday_type: holiday.type ?? "public", location: holiday.location,
    }));
  }), (row) => `${row.company_id}|${row.holiday_date}|${row.name}`);
  await client.query("delete from public.holidays");
  await client.query(
    `insert into public.holidays (id, company_id, holiday_date, name, holiday_type, location)
     select id, company_id, holiday_date::date, name, holiday_type, location
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, holiday_date text, name text, holiday_type text, location text)
     on conflict (id) do update set holiday_date = excluded.holiday_date, name = excluded.name, holiday_type = excluded.holiday_type, location = excluded.location`,
    [JSON.stringify(holidays)],
  );

  const leaveBalances = Object.entries(state.hr.leaveBalancesByEmployee).flatMap(([employeeId, balances]) => {
    const employee = employeeById.get(employeeId);
    if (!employee) return [];
    return balances.map((balance) => ({
      id: `${employeeId}:leave:${balance.type.toLowerCase().replace(/[^a-z0-9]+/g, "-")}:${new Date().getFullYear()}`,
      company_id: employee.companyId,
      employee_id: employee.id,
      leave_type_id: `${employee.companyId}:leave:${balance.type.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      year: new Date().getFullYear(),
      entitled: balance.entitled,
      used: balance.used,
      pending: 0,
    }));
  });
  await client.query(
    `insert into public.leave_balances (id, company_id, employee_id, leave_type_id, year, entitled, used, pending)
     select id, company_id, employee_id, leave_type_id, year, entitled, used, pending
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, leave_type_id text, year integer, entitled numeric, used numeric, pending numeric)
     on conflict (id) do update set entitled = excluded.entitled, used = excluded.used, pending = excluded.pending`,
    [JSON.stringify(uniqueBy(leaveBalances, (row) => row.id))],
  );

  const attendanceRequests = state.hr.attendanceRequests.flatMap((request) => {
    const employee = employeeById.get(request.employeeId);
    const workDate = isoDate(request.date);
    if (!employee || !workDate) return [];
    const timestamp = (value: string | null) => {
      if (!value) return null;
      let normalized = value;
      if (/^\d{2}:\d{2}$/.test(value)) normalized = `${workDate}T${value}:00Z`;
      else if (/^\d{2}:\d{2}:\d{2}$/.test(value)) normalized = `${workDate}T${value}Z`;
      return isoTime(normalized, "") || null;
    };
    return [{
      id: request.id, company_id: employee.companyId, employee_id: employee.id,
      work_date: workDate, request_type: request.kind, requested_check_in: timestamp(request.requestedIn),
      requested_check_out: timestamp(request.requestedOut), reason: request.note ?? "",
      status: request.status, created_at: isoTime(request.submittedAt, updatedAt),
    }];
  });
  await client.query(
    `insert into public.attendance_requests (id, company_id, employee_id, work_date, request_type, requested_check_in, requested_check_out, reason, status, created_at)
     select id, company_id, employee_id, work_date::date, request_type, requested_check_in::timestamptz, requested_check_out::timestamptz, reason, status, created_at::timestamptz
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, work_date text, request_type text, requested_check_in text, requested_check_out text, reason text, status text, created_at text)
     on conflict (id) do update set status = excluded.status, reason = excluded.reason,
       work_date = excluded.work_date, requested_check_in = excluded.requested_check_in, requested_check_out = excluded.requested_check_out`,
    [JSON.stringify(attendanceRequests)],
  );

  const documentRows = state.documents.rows.flatMap((document) => {
    const employee = employeeById.get(document.employeeId);
    if (!employee) return [];
    return [{
      id: document.id, company_id: employee.companyId, employee_id: employee.id,
      document_type: document.category ?? "Other", title: document.title, review_status: document.status ?? "pending",
      metadata: document, created_at: isoTime(document.uploadedAt, updatedAt),
    }];
  });
  await client.query("delete from public.documents where not (id = any($1::text[]))", [
    documentRows.map((row) => row.id),
  ]);
  await client.query(
    `insert into public.documents (id, company_id, employee_id, document_type, title, review_status, metadata, created_at)
     select id, company_id, employee_id, document_type, title, review_status, metadata, created_at::timestamptz
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, document_type text, title text, review_status text, metadata jsonb, created_at text)
     on conflict (id) do update set title = excluded.title, review_status = excluded.review_status, metadata = excluded.metadata`,
    [JSON.stringify(documentRows)],
  );

  await client.query(
    `insert into public.board_notes (id, company_id, title, body, note_type, payload, created_at)
     select id, company_id, title, body, note_type, payload, created_at::timestamptz
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, title text, body text, note_type text, payload jsonb, created_at text)
     on conflict (id) do update set company_id = excluded.company_id, title = excluded.title, body = excluded.body, payload = excluded.payload`,
    [JSON.stringify(state.notes.map((note) => ({
      id: note.id,
      company_id: note.companyId && companyIds.has(note.companyId) ? note.companyId : DEFAULT_COMPANY_ID,
      title: "Team note",
      body: note.body ?? "", note_type: "general", payload: note, created_at: isoTime(note.createdAt, updatedAt),
    })))],
  );

  const performanceGoals = state.performance.kras.flatMap((goal) => {
    const employee = employeeById.get(goal.employeeId);
    return employee ? [{
      id: goal.id, company_id: employee.companyId, employee_id: employee.id, title: goal.title,
      description: goal.description ?? "", status: goal.status ?? "active",
      progress: Math.min(999, Number(goal.progress) || 0), payload: goal,
    }] : [];
  });
  await client.query(
    `insert into public.performance_goals (id, company_id, employee_id, title, description, status, progress, payload)
     select id, company_id, employee_id, title, description, status, progress, payload
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, title text, description text, status text, progress numeric, payload jsonb)
     on conflict (id) do update set title = excluded.title, description = excluded.description,
       status = excluded.status, progress = excluded.progress, payload = excluded.payload`,
    [JSON.stringify(performanceGoals)],
  );

  const praisePosts = state.praises.rows.map((post) => ({
    id: post.id,
    company_id: employeeById.get(post.toId)?.companyId ?? employeeById.get(post.fromId)?.companyId ?? DEFAULT_COMPANY_ID,
    recipient_employee_id: employeeById.has(post.toId) ? post.toId : null,
    message: post.body ?? "", category: post.kind ?? "recognition", payload: post,
    created_at: isoTime(post.createdAt, updatedAt),
  }));
  await client.query(
    `insert into public.praise_posts (id, company_id, recipient_employee_id, message, category, payload, created_at)
     select id, company_id, recipient_employee_id, message, category, payload, created_at::timestamptz
     from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, recipient_employee_id text, message text, category text, payload jsonb, created_at text)
     on conflict (id) do update set message = excluded.message, category = excluded.category, payload = excluded.payload`,
    [JSON.stringify(praisePosts)],
  );

  const displaySettings = Object.entries(state.displaySettings).filter(([, value]) => value != null).flatMap(([settingKey, settingValue]) =>
    state.companies.map((company) => ({ company_id: company.id, setting_key: settingKey, setting_value: settingValue })),
  );
  await client.query(
    `insert into public.display_settings (company_id, setting_key, setting_value)
     select company_id, setting_key, setting_value from jsonb_to_recordset($1::jsonb) as x(company_id text, setting_key text, setting_value jsonb)
     on conflict (company_id, setting_key) do update set setting_value = excluded.setting_value, updated_at = now()`,
    [JSON.stringify(displaySettings)],
  );

  const platformSettings = Object.entries(state.platform.settings)
    .filter(([, value]) => value != null)
    .map(([settingKey, settingValue]) => ({ setting_key: settingKey, setting_value: settingValue }));
  await client.query(
    `insert into public.platform_settings (setting_key, setting_value)
     select setting_key, setting_value from jsonb_to_recordset($1::jsonb) as x(setting_key text, setting_value jsonb)
      on conflict ((coalesce(company_id, '*')), setting_key) do update set setting_value = excluded.setting_value, updated_at = now()`,
    [JSON.stringify(platformSettings)],
  );
}

function mirrorRelational() {
  const companies = snapshotCompanies();
  replaceTable(
    "companies",
    ["id", "slug", "legal_name", "short_name", "status", "payload"],
    companies.map((row) => [
      row.id,
      row.slug,
      row.legalName,
      row.shortName,
      row.status,
      JSON.stringify(row),
    ]),
  );

  const hr = snapshotHrData();
  replaceTable(
    "employees",
    [
      "id",
      "company_id",
      "employee_code",
      "email",
      "phone",
      "first_name",
      "last_name",
      "department",
      "designation",
      "status",
      "payload",
    ],
    hr.employees.map((row) => [
      row.id,
      row.companyId,
      row.employeeCode,
      row.email,
      row.phone,
      row.firstName,
      row.lastName,
      row.department,
      row.designation,
      row.status,
      JSON.stringify(row),
    ]),
  );

  const users = [...hr.demoAccounts, ...snapshotExtraAccounts()];
  replaceTable(
    "users",
    ["id", "email", "name", "phone", "role", "employee_id", "company_id", "payload"],
    users.map((row) => [
      row.id,
      row.email,
      row.name,
      row.phone,
      row.role,
      row.employeeId,
      row.companyId,
      JSON.stringify(row),
    ]),
  );

  replaceTable(
    "leave_requests",
    ["id", "employee_id", "type", "status", "from_date", "to_date", "payload"],
    hr.leaveRequests.map((row) => [
      row.id,
      row.employeeId,
      row.type,
      row.status,
      row.from,
      row.to,
      JSON.stringify(row),
    ]),
  );

  replaceTable(
    "holidays",
    ["id", "date", "name", "type", "payload"],
    hr.holidays.map((row) => [row.id, row.date, row.name, row.type, JSON.stringify(row)]),
  );
}

function hydrateFromSqlite() {
  getDatabase();
  if (!readMeta("schemaVersion")) return false;
  restoreSnapshots({
    hr: readCollection<ReturnType<typeof snapshotHrData>>("hr") ?? undefined,
    extraAccounts: readCollection<AuthUser[]>("extraAccounts") ?? undefined,
    companies: readCollection<TenantCompany[]>("companies") ?? undefined,
    displaySettings: readCollection<DisplaySettings>("displaySettings") ?? undefined,
    userThemes: readCollection<Record<string, ThemeMode>>("userThemes") ?? undefined,
    documents: readCollection<ReturnType<typeof snapshotDocuments>>("documents") ?? undefined,
    notes: readCollection<BoardNote[]>("notes") ?? undefined,
    praises: readCollection<ReturnType<typeof snapshotPraises>>("praises") ?? undefined,
    notificationReads: readCollection<[string, string[]][]>("notificationReads") ?? undefined,
    platform: readCollection<ReturnType<typeof snapshotPlatform>>("platform") ?? undefined,
    performance: readCollection<ReturnType<typeof snapshotPerformance>>("performance") ?? undefined,
    payrollRuns: readCollection<PayrollRunsSnapshot>("payrollRuns") ?? undefined,
    salaryStructures: readCollection<SalaryStructuresSnapshot>("salaryStructures") ?? undefined,
    modules: readCollection<ReturnType<typeof snapshotModules>>("modules") ?? undefined,
    workplace: readCollection<ReturnType<typeof snapshotWorkplace>>("workplace") ?? undefined,
  });
  return true;
}

// What this copy last read from / wrote to SQLite, per collection. Saving skips anything
// unchanged, so plain reads cost almost nothing and never bump the version other copies watch.
const lastWritten = new Map<string, string>();

function rememberSnapshots() {
  lastWritten.clear();
  const rows = getDatabase().prepare("SELECT name, payload FROM collections").all() as {
    name: string;
    payload: string;
  }[];
  for (const row of rows) lastWritten.set(row.name, row.payload);
}

function persistToSqlite() {
  const database = getDatabase();
  const state = snapshots();
  const changed: [string, unknown, string][] = [];
  for (const [name, payload] of Object.entries(state)) {
    const text = JSON.stringify(payload);
    if (lastWritten.get(name) !== text) changed.push([name, payload, text]);
  }
  if (!changed.length && readMeta("schemaVersion")) return;

  database.exec("BEGIN");
  try {
    for (const [name, payload] of changed) writeCollection(name, payload);
    mirrorRelational();
    writeMeta("schemaVersion", SCHEMA_VERSION);
    writeMeta("seededAt", readMeta("seededAt") ?? new Date().toISOString());
    writeMeta("updatedAt", new Date().toISOString());
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  for (const [name, , text] of changed) lastWritten.set(name, text);
  lastSqliteStamp = readMeta("updatedAt");
}

// Next.js can run API routes / pages with separate copies of the in-memory
// state. Every copy writes the whole snapshot, so a copy that never saw a
// newer save would overwrite it. Reload whenever another copy saved newer data.
let lastSqliteStamp: string | null = null;

function refreshFromSqliteIfChanged() {
  getDatabase();
  const stamp = readMeta("updatedAt");
  if (stamp && stamp !== lastSqliteStamp) {
    hydrateFromSqlite();
    rememberSnapshots();
    lastSqliteStamp = stamp;
  }
}

export async function persistDatabase() {
  if (!hydrated) return;
  persistPromise = persistPromise.catch(() => undefined).then(async () => {
    if (process.env.DATABASE_URL) await persistToPostgres();
    else persistToSqlite();
  });
  return persistPromise;
}

export async function schedulePersist() {
  await persistDatabase();
}

export async function ensureDatabase() {
  if (hydrated) {
    if (process.env.DATABASE_URL) await refreshFromPostgresIfChanged();
    else refreshFromSqliteIfChanged();
    return;
  }
  if (hydration) return hydration;
  if (process.env.VERCEL && !process.env.DATABASE_URL && process.env.DISABLE_DEMO_LOGIN === "true") {
    throw new Error("DATABASE_URL is required in Vercel when demo mode is disabled.");
  }

  hydration = (async () => {
    if (process.env.DATABASE_URL) {
      const restored = await hydrateFromPostgres();
      if (!restored) {
        hydrateFromSqlite();
        await persistToPostgres(true);
        hydrated = true;
        return;
      }
      if (postgresNeedsUpgrade) await persistToPostgres(true);
    } else {
      hydrateFromSqlite();
      rememberSnapshots();
      lastSqliteStamp = readMeta("updatedAt");
    }

    hydrated = true;
    if (!process.env.DATABASE_URL && !readMeta("schemaVersion")) {
      persistToSqlite();
      console.info(`HRMS SQLite database created at ${DATABASE_PATH}`);
    }
  })();

  try {
    await hydration;
  } finally {
    hydration = null;
  }
}
