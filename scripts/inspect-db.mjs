// Read-only look at the local SQLite store: node scripts/inspect-db.mjs
import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync("data/hrms.sqlite", { readOnly: true });
const rows = db.prepare("select name, payload, updated_at from collections").all();
for (const row of rows) console.log(`- ${row.name}: ${row.payload.length} chars, updated ${row.updated_at}`);

const get = (name) => JSON.parse(rows.find((row) => row.name === name)?.payload ?? "null");
const hr = get("hr");
const piyush = hr?.demoAccounts?.find((a) => a.email.startsWith("piyush"));
console.log("Piyush roles in store:", piyush?.roles);
console.log("employees in store:", hr?.employees?.length, "| Gaurav employee:", hr?.employees?.some((e) => /gaurav/i.test(e.firstName)));
console.log("extraAccounts:", JSON.stringify(get("extraAccounts")));
