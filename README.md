# Northstar HRMS

A Keka-inspired HR web app with employee directory, leave, attendance, and read-only payroll — built with Next.js App Router, TypeScript, Tailwind CSS, and shadcn/ui-style primitives.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3847](http://localhost:3847).

Production-style run:

```bash
npm run build
npm start
```

## Authentication

Authentication uses Supabase Auth. An HR administrator must first create and assign an HRMS account; the account owner then activates it with their company email and confirms the email address. In demo mode, the login page also lists demo users; click one, or sign in with any demo email and the password `password`. Demo mode is on during `npm run dev` and in any production build without Supabase Auth configured. Set `DISABLE_DEMO_LOGIN=true` to turn it off.

## Payroll

Salary setup with maker–checker verification, pay runs and NACHA ACH bank file generation are described in [docs/payroll.md](docs/payroll.md). Demo companies, admin roles and how company data is kept separate are in [docs/companies-and-roles.md](docs/companies-and-roles.md).

Attendance, leave, the team calendar, and payroll follow the real current date in Asia/Kolkata. The open month is calculated from today; earlier payslips, documents, finance records, leave, and attendance requests stay on file.

## Application guide

Open [http://localhost:3847/docs](http://localhost:3847/docs) while the app is running, or open [docs/hrms-guide.html](docs/hrms-guide.html). The guide covers flow diagrams, UI and API hierarchy, the full list of roles and their permissions, which role can open which page, module permissions, and every API payload and response. The same role list is in [docs/roles-and-permissions.md](docs/roles-and-permissions.md). After a role, page, or route change, rebuild it:

```bash
npm run docs
```

## Main API routes

All JSON under `/api/...`. Authenticated routes require a verified Supabase Auth session and a linked active HRMS account.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Body `{ email, password }` → `{ user, message }` + sets cookie |
| `POST` | `/api/auth/logout` | Clears session cookie |
| `GET` | `/api/auth/me` | Current Supabase-authenticated user and linked employee |
| `GET` | `/api/employees` | Employee directory (`q`, `department` query params) |
| `GET` | `/api/employees/:id` | Single employee |
| `GET` | `/api/leave` | Leave balances + requests (`scope=team\|mine`, `status`) |
| `GET` | `/api/attendance` | Monthly attendance summary (`employeeId` optional) |
| `GET` | `/api/payroll` | Read-only payslips (`scope=mine` for self) |

Error shape:

```json
{ "error": { "code": "UNAUTHORIZED", "message": "Sign in to continue." } }
```

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- shadcn/ui primitives (Button, Input, Label, Avatar, Separator, Badge)
- Route Handlers for REST APIs
- Supabase PostgreSQL is the configured hosted source of app snapshots and core domain records; local development without `DATABASE_URL` can still use SQLite.

## Vercel deployment

Set `DATABASE_URL` in Vercel to store app data in Supabase Postgres. Without it, Vercel uses temporary SQLite storage, and changes reset when the server restarts. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from [.env.example](.env.example) to switch sign-in to Supabase Auth, then redeploy. Review [supabase/README.md](supabase/README.md) for the account-linking migration and remaining persistence limitations before using real HR/payroll records.
