# Supabase database setup

The initial PostgreSQL schema is in `migrations/20261218000100_initial_schema.sql`. It creates separate tables for tenants, employee records, accounts, RBAC roles/permissions, leave, attendance, payroll, documents, notifications, performance, platform configuration, audit, and supporting data. Row-level security is enabled with default-deny policies. The schema and policies have been applied to the configured Supabase project; its Table Editor lists 37 public tables. The existing app permission catalog is also seeded: 16 roles, 19 modules, 502 allowed grants, and 69 RLS policies. Saved accounts that still name a retired custom role are rewritten onto the system role that now owns that work.

## Required setup

1. Create a Supabase project in your account and choose a strong database password.
2. In the Supabase SQL Editor, apply the initial migration. Review SQL Editor errors before continuing.
3. Set the Supabase **transaction pooler** connection string as `DATABASE_URL` in local `.env.local` and Vercel Project → Settings → Environment Variables. Keep it server-only; never use a `NEXT_PUBLIC_` prefix or commit the real value. The app expects the private server Postgres connection, not the public anon key.
4. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from Supabase Project → Connect/API Keys to local `.env.local` and Vercel. The publishable key is okay to expose; do not use or expose a secret/service-role key.
5. Apply `migrations/20261218000300_auth_profiles.sql` in the SQL Editor. Enable email confirmation in Supabase Auth settings. Accounts must already exist in `user_accounts` and `user_roles` before users activate them.
6. Configure the same three variables in Vercel for Production, Preview, and Development, then redeploy. A Vercel deployment without `DATABASE_URL` runs in demo mode on temporary SQLite. Set `DISABLE_DEMO_LOGIN=true` to make that deployment fail instead.
7. Imported demo users do not yet have Supabase Auth passwords. Each matching account must use “Activate an existing HRMS account” and confirm its email before signing in.

## Important status

The local demo dataset has been copied into Supabase: 3 companies, 31 employees, 22 accounts, 7 leave requests, 36 company holiday rows, and 162 document metadata rows. The complete legacy collection snapshots are retained in the RLS-protected `app_data` table. With `DATABASE_URL` configured, the API runtime hydrates its current domain modules from those snapshots and persists successful response state back to Postgres. Local development without `DATABASE_URL` continues using SQLite.

When Supabase Auth is configured, the code verifies the Supabase session and takes roles and company from the matching HRMS account in the server-side data. It hydrates from Supabase on requests and persists data to snapshots in `app_data`, with key company, employee, account/role, leave, holiday, attendance-request, document, note, performance-goal, praise, display, and platform-setting records mirrored into visible tables. The current Vercel project still needs its environment variables and Auth-link migration configured before this code can run there.

This remains a compatibility bridge rather than a fully normalized repository migration: domain functions still mutate in-memory state per serverless instance, snapshots can race during concurrent writes, and some complex domains remain in JSON snapshots rather than individually normalized rows. Do not use for real HR/payroll operations until table-specific transactional repositories, sensitive-field access controls, complete tenant/role authorization tests, and persistent document storage are implemented.

The current public demo login and unsigned cookie are not production authentication. Supabase Auth integration and removal of demo-only credentials are part of the application migration, not accomplished by applying this schema alone.
