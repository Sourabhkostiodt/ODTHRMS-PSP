import {
  DATABASE_PATH,
  getDatabase,
  readCollection,
  readMeta,
  replaceTable,
  writeCollection,
  writeMeta,
} from "@/lib/db";
import { restoreHrData, snapshotHrData } from "@/lib/data";
import {
  restoreCompanies,
  snapshotCompanies,
  type TenantCompany,
} from "@/lib/companies";
import {
  restoreDisplaySettings,
  snapshotDisplaySettings,
  type DisplaySettings,
} from "@/lib/display-settings";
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
  repairManagedAccountLinks,
  restoreExtraAccounts,
  snapshotExtraAccounts,
} from "@/lib/users";
import type { AuthUser } from "@/lib/types";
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
  documents: ReturnType<typeof snapshotDocuments>;
  notes: BoardNote[];
  praises: ReturnType<typeof snapshotPraises>;
  notificationReads: ReturnType<typeof snapshotNotificationReads>;
  platform: ReturnType<typeof snapshotPlatform>;
  performance: ReturnType<typeof snapshotPerformance>;
  payrollRuns: PayrollRunsSnapshot;
  salaryStructures: SalaryStructuresSnapshot;
  modules: ReturnType<typeof snapshotModules>;
};

function snapshots(): SnapshotSet {
  return {
    hr: snapshotHrData(),
    extraAccounts: snapshotExtraAccounts(),
    companies: snapshotCompanies(),
    displaySettings: snapshotDisplaySettings(),
    documents: snapshotDocuments(),
    notes: snapshotNotes(),
    praises: snapshotPraises(),
    notificationReads: snapshotNotificationReads(),
    platform: snapshotPlatform(),
    performance: snapshotPerformance(),
    payrollRuns: snapshotPayrollRuns(),
    salaryStructures: snapshotSalaryStructures(),
    modules: snapshotModules(),
  };
}

function restoreSnapshots(data: Partial<SnapshotSet>) {
  if (data.hr) restoreHrData(data.hr);
  if (data.extraAccounts) restoreExtraAccounts(data.extraAccounts);
  if (data.companies) restoreCompanies(data.companies);
  if (data.displaySettings) restoreDisplaySettings(data.displaySettings);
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
  // Older logins shared their creator's employee record; give each its own.
  repairManagedAccountLinks();
  // Payslips are derived from employees and approved salary structures.
  rebuildPayslips();
}

async function hydrateFromPostgres() {
  const result = await query<{ id: string; payload: unknown }>(
    `select id, payload from public.app_data
     where data_type like 'hrms_snapshot:%' or data_type like 'legacy_snapshot:%'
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
  return true;
}

async function persistToPostgres() {
  const state = snapshots();
  const updatedAt = new Date().toISOString();
  await withTransaction(async (client) => {
    await Promise.all(Object.entries(state).map(([name, payload]) =>
      client.query(
        `insert into public.app_data (id, data_type, payload, updated_at)
         values ($1, $2, $3::jsonb, $4)
         on conflict (id) do update set payload = excluded.payload,
           data_type = excluded.data_type, updated_at = excluded.updated_at`,
        [`hrms-snapshot:${name}`, `hrms_snapshot:${name}`, JSON.stringify(payload), updatedAt],
      ),
    ));

    await client.query(
      `insert into public.companies (id, slug, legal_name, short_name, portal_title, email_domain, hq_location, gst_number, billing_cycle, status)
       select id, slug, legal_name, short_name, portal_title, email_domain, hq_location, gst_number, billing_cycle, status
       from jsonb_to_recordset($1::jsonb) as x(id text, slug text, legal_name text, short_name text, portal_title text, email_domain text, hq_location text, gst_number text, billing_cycle text, status text)
       on conflict (id) do update set slug = excluded.slug, legal_name = excluded.legal_name, short_name = excluded.short_name,
         portal_title = excluded.portal_title, email_domain = excluded.email_domain, hq_location = excluded.hq_location,
         gst_number = excluded.gst_number, billing_cycle = excluded.billing_cycle, status = excluded.status, updated_at = now()`,
      [JSON.stringify(state.companies.map((row) => ({
        id: row.id, slug: row.slug, legal_name: row.legalName, short_name: row.shortName,
        portal_title: row.hubName, email_domain: row.domain, hq_location: row.location,
        gst_number: row.gstNumber, billing_cycle: row.billingCycle, status: row.status,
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
        ...row, company_id: row.companyId, employee_code: row.employeeCode, first_name: row.firstName,
        last_name: row.lastName, manager_id: null, employment_status: row.status,
        date_of_joining: row.joinDate, date_of_birth: row.dateOfBirth,
      })))],
    );

    await client.query(
      `update public.employees employee set manager_id = managers.manager_id
       from jsonb_to_recordset($1::jsonb) as managers(employee_id text, manager_id text)
       where employee.id = managers.employee_id`,
      [JSON.stringify(state.hr.employees.map((row) => ({ employee_id: row.id, manager_id: row.managerId })))],
    );

    const accounts = [...state.hr.demoAccounts, ...state.extraAccounts];
    await client.query(
      `insert into public.user_accounts (id, company_id, employee_id, email, full_name, phone, is_active, metadata)
       select id, company_id, employee_id, email, full_name, phone, is_active, metadata
       from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, email text, full_name text, phone text, is_active boolean, metadata jsonb)
       on conflict (id) do update set company_id = excluded.company_id, employee_id = excluded.employee_id,
         email = excluded.email, full_name = excluded.full_name, phone = excluded.phone, is_active = excluded.is_active,
         metadata = excluded.metadata, updated_at = now()`,
      [JSON.stringify(accounts.map((account) => ({
        id: account.id, company_id: account.companyId, employee_id: account.employeeId, email: account.email,
        full_name: account.name, phone: account.phone, is_active: true, metadata: account,
      })))],
    );

    if (accounts.length) {
      const accountIds = accounts.map((account) => account.id);
      await client.query("delete from public.user_roles where account_id = any($1::text[])", [accountIds]);
      const assignments = accounts.flatMap((account) => [...new Set(account.roles ?? [])].map((roleId) => ({
        account_id: account.id, company_id: account.companyId, role_id: roleId,
      })));
      await client.query(
        `insert into public.user_roles (account_id, company_id, role_id)
         select account_id, company_id, role_id
         from jsonb_to_recordset($1::jsonb) as x(account_id text, company_id text, role_id text)`,
        [JSON.stringify(assignments)],
      );
    }

    const employeeById = new Map(state.hr.employees.map((employee) => [employee.id, employee]));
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
      if (!employee) return [];
      const leaveTypeId = `${employee.companyId}:leave:${request.type.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      return [{
        id: request.id, company_id: employee.companyId, employee_id: employee.id, leave_type_id: leaveTypeId,
        from_date: request.from, to_date: request.to, days: request.days, status: request.status,
        reason: request.reason ?? "", review_note: request.approverComment ?? "", created_at: request.submittedAt,
      }];
    });
    await client.query(
      `insert into public.leave_requests (id, company_id, employee_id, leave_type_id, from_date, to_date, days, status, reason, review_note, created_at)
       select id, company_id, employee_id, leave_type_id, from_date::date, to_date::date, days, status, reason, review_note, created_at::timestamptz
       from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, leave_type_id text, from_date text, to_date text, days numeric, status text, reason text, review_note text, created_at text)
       on conflict (id) do update set status = excluded.status, reason = excluded.reason, review_note = excluded.review_note`,
      [JSON.stringify(leaveRequests)],
    );

    const holidays = state.hr.holidays.flatMap((holiday) => {
      const companies = holiday.companyId
        ? state.companies.filter((company) => company.id === holiday.companyId)
        : state.companies;
      return companies.map((company) => ({
        id: `${company.id}:${holiday.id}`, company_id: company.id, holiday_date: holiday.date,
        name: holiday.name, holiday_type: holiday.type, location: holiday.location,
      }));
    });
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
      [JSON.stringify(leaveBalances)],
    );

    const attendanceRequests = state.hr.attendanceRequests.flatMap((request) => {
      const employee = employeeById.get(request.employeeId);
      if (!employee) return [];
      const timestamp = (value: string | null) => {
        if (!value) return null;
        let normalized = value;
        if (/^\d{2}:\d{2}$/.test(value)) normalized = `${request.date}T${value}:00Z`;
        else if (/^\d{2}:\d{2}:\d{2}$/.test(value)) normalized = `${request.date}T${value}Z`;
        return normalized;
      };
      return [{
        id: request.id, company_id: employee.companyId, employee_id: employee.id,
        work_date: request.date, request_type: request.kind, requested_check_in: timestamp(request.requestedIn),
        requested_check_out: timestamp(request.requestedOut), reason: request.note ?? "",
        status: request.status, created_at: request.submittedAt,
      }];
    });
    await client.query(
      `insert into public.attendance_requests (id, company_id, employee_id, work_date, request_type, requested_check_in, requested_check_out, reason, status, created_at)
       select id, company_id, employee_id, work_date::date, request_type, requested_check_in::timestamptz, requested_check_out::timestamptz, reason, status, created_at::timestamptz
       from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, employee_id text, work_date text, request_type text, requested_check_in text, requested_check_out text, reason text, status text, created_at text)
       on conflict (id) do update set status = excluded.status, reason = excluded.reason,
         requested_check_in = excluded.requested_check_in, requested_check_out = excluded.requested_check_out`,
      [JSON.stringify(attendanceRequests)],
    );

    const documentRows = state.documents.rows.flatMap((document) => {
      const employee = employeeById.get(document.employeeId);
      if (!employee) return [];
      return [{
        id: document.id, company_id: employee.companyId, employee_id: employee.id,
        document_type: document.category, title: document.title, review_status: document.status,
        metadata: document, created_at: document.uploadedAt,
      }];
    });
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
       on conflict (id) do update set title = excluded.title, body = excluded.body, payload = excluded.payload`,
      [JSON.stringify(state.notes.map((note) => ({
        id: note.id, company_id: state.companies[0]?.id, title: "Team note",
        body: note.body ?? "", note_type: "general", payload: note, created_at: note.createdAt,
      })))],
    );

    const performanceGoals = state.performance.kras.flatMap((goal) => {
      const employee = employeeById.get(goal.employeeId);
      return employee ? [{
        id: goal.id, company_id: employee.companyId, employee_id: employee.id, title: goal.title,
        description: goal.description ?? "", status: goal.status, progress: goal.progress, payload: goal,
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
      id: post.id, company_id: employeeById.get(post.toId)?.companyId ?? state.companies[0]?.id,
      recipient_employee_id: employeeById.has(post.toId) ? post.toId : null,
      message: post.body, category: post.kind, payload: post, created_at: post.createdAt,
    }));
    await client.query(
      `insert into public.praise_posts (id, company_id, recipient_employee_id, message, category, payload, created_at)
       select id, company_id, recipient_employee_id, message, category, payload, created_at::timestamptz
       from jsonb_to_recordset($1::jsonb) as x(id text, company_id text, recipient_employee_id text, message text, category text, payload jsonb, created_at text)
       on conflict (id) do update set message = excluded.message, category = excluded.category, payload = excluded.payload`,
      [JSON.stringify(praisePosts)],
    );

    const displaySettings = Object.entries(state.displaySettings).flatMap(([settingKey, settingValue]) =>
      state.companies.map((company) => ({ company_id: company.id, setting_key: settingKey, setting_value: settingValue })),
    );
    await client.query(
      `insert into public.display_settings (company_id, setting_key, setting_value)
       select company_id, setting_key, setting_value from jsonb_to_recordset($1::jsonb) as x(company_id text, setting_key text, setting_value jsonb)
       on conflict (company_id, setting_key) do update set setting_value = excluded.setting_value, updated_at = now()`,
      [JSON.stringify(displaySettings)],
    );

    const platformSettings = Object.entries(state.platform.settings).map(([settingKey, settingValue]) => ({ setting_key: settingKey, setting_value: settingValue }));
    await client.query(
      `insert into public.platform_settings (setting_key, setting_value)
       select setting_key, setting_value from jsonb_to_recordset($1::jsonb) as x(setting_key text, setting_value jsonb)
        on conflict ((coalesce(company_id, '*')), setting_key) do update set setting_value = excluded.setting_value, updated_at = now()`,
      [JSON.stringify(platformSettings)],
    );
  });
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
    documents: readCollection<ReturnType<typeof snapshotDocuments>>("documents") ?? undefined,
    notes: readCollection<BoardNote[]>("notes") ?? undefined,
    praises: readCollection<ReturnType<typeof snapshotPraises>>("praises") ?? undefined,
    notificationReads: readCollection<[string, string[]][]>("notificationReads") ?? undefined,
    platform: readCollection<ReturnType<typeof snapshotPlatform>>("platform") ?? undefined,
    performance: readCollection<ReturnType<typeof snapshotPerformance>>("performance") ?? undefined,
    payrollRuns: readCollection<PayrollRunsSnapshot>("payrollRuns") ?? undefined,
    salaryStructures: readCollection<SalaryStructuresSnapshot>("salaryStructures") ?? undefined,
    modules: readCollection<ReturnType<typeof snapshotModules>>("modules") ?? undefined,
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
  persistPromise = persistPromise.then(async () => {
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
    if (process.env.DATABASE_URL) await hydrateFromPostgres();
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
        hydrated = true;
        await persistToPostgres();
        return;
      }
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
