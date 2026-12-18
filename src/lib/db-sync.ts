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
import { restoreExtraAccounts, snapshotExtraAccounts } from "@/lib/users";
import type { AuthUser } from "@/lib/types";

const SCHEMA_VERSION = "1";

let hydrated = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let writing = false;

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

export function persistDatabase() {
  if (!hydrated || writing) return;
  writing = true;
  try {
    getDatabase();
    writeCollection("hr", snapshotHrData());
    writeCollection("extraAccounts", snapshotExtraAccounts());
    writeCollection("companies", snapshotCompanies());
    writeCollection("displaySettings", snapshotDisplaySettings());
    writeCollection("documents", snapshotDocuments());
    writeCollection("notes", snapshotNotes());
    writeCollection("praises", snapshotPraises());
    writeCollection("notificationReads", snapshotNotificationReads());
    writeCollection("platform", snapshotPlatform());
    writeCollection("performance", snapshotPerformance());
    mirrorRelational();
    writeMeta("schemaVersion", SCHEMA_VERSION);
    writeMeta("seededAt", readMeta("seededAt") ?? new Date().toISOString());
    writeMeta("updatedAt", new Date().toISOString());
  } finally {
    writing = false;
  }
}

export function schedulePersist() {
  if (!hydrated) return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      persistDatabase();
    } catch (error) {
      console.error("Failed to persist HRMS database", error);
    }
  }, 80);
}

export function ensureDatabase() {
  if (hydrated) return;
  getDatabase();

  const seeded = readMeta("schemaVersion");
  if (!seeded) {
    hydrated = true;
    persistDatabase();
    console.info(`HRMS SQLite database created at ${DATABASE_PATH}`);
    return;
  }

  const hr = readCollection<ReturnType<typeof snapshotHrData>>("hr");
  if (hr) restoreHrData(hr);

  const extra = readCollection<AuthUser[]>("extraAccounts");
  if (extra) restoreExtraAccounts(extra);

  const companies = readCollection<TenantCompany[]>("companies");
  if (companies) restoreCompanies(companies);

  const display = readCollection<DisplaySettings>("displaySettings");
  if (display) restoreDisplaySettings(display);

  const documents = readCollection<ReturnType<typeof snapshotDocuments>>("documents");
  if (documents) restoreDocuments(documents);

  const notes = readCollection<BoardNote[]>("notes");
  if (notes) restoreNotes(notes);

  const praises = readCollection<ReturnType<typeof snapshotPraises>>("praises");
  if (praises) restorePraises(praises);

  const reads = readCollection<[string, string[]][]>("notificationReads");
  if (reads) restoreNotificationReads(reads);

  const platform = readCollection<ReturnType<typeof snapshotPlatform>>("platform");
  if (platform) restorePlatform(platform);

  const performance = readCollection<ReturnType<typeof snapshotPerformance>>("performance");
  if (performance) restorePerformance(performance);

  hydrated = true;
}
