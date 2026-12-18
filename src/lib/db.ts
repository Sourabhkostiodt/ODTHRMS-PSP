import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

type Statement = {
  run: (...params: unknown[]) => unknown;
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
};

type SqliteDb = {
  exec: (sql: string) => void;
  prepare: (sql: string) => Statement;
};

export const DATABASE_PATH = process.env.VERCEL
  ? path.join("/tmp", "hrms.sqlite")
  : path.join(process.cwd(), "data", "hrms.sqlite");

let db: SqliteDb | null = null;

function openDatabase(): SqliteDb {
  if (db) return db;
  fs.mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });
  db = new DatabaseSync(DATABASE_PATH) as unknown as SqliteDb;
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL,
      legal_name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      status TEXT NOT NULL,
      payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      employee_code TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      department TEXT,
      designation TEXT,
      status TEXT,
      payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL,
      employee_id TEXT,
      company_id TEXT,
      payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      from_date TEXT NOT NULL,
      to_date TEXT NOT NULL,
      payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS holidays (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collections (
      name TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  return db;
}

export function getDatabase() {
  return openDatabase();
}

export function readMeta(key: string): string | null {
  const row = openDatabase().prepare("SELECT value FROM meta WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function writeMeta(key: string, value: string) {
  openDatabase()
    .prepare(
      "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .run(key, value);
}

export function readCollection<T>(name: string): T | null {
  const row = openDatabase()
    .prepare("SELECT payload FROM collections WHERE name = ?")
    .get(name) as { payload: string } | undefined;
  if (!row) return null;
  return JSON.parse(row.payload) as T;
}

export function writeCollection(name: string, value: unknown) {
  openDatabase()
    .prepare(
      `INSERT INTO collections (name, payload, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
    )
    .run(name, JSON.stringify(value), new Date().toISOString());
}

export function replaceTable(
  table: string,
  columns: string[],
  rows: unknown[][],
) {
  const database = openDatabase();
  database.exec(`DELETE FROM ${table}`);
  if (!rows.length) return;
  const placeholders = columns.map(() => "?").join(", ");
  const insert = database.prepare(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`,
  );
  for (const row of rows) insert.run(...row);
}
