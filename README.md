# Northstar HRMS

A Keka-inspired HR web app with dummy login, an employee directory, leave, attendance, and read-only payroll — built with Next.js App Router, TypeScript, Tailwind CSS, and shadcn/ui-style primitives.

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

## Demo login

Any listed demo email works with password `password`:

| Email | Role |
| --- | --- |
| `admin@company.com` | HR admin |
| `rahul@company.com` | Manager |
| `priya@company.com` | Employee |

Other emails also work if the password is `password` (they map to a sample employee session).

Session is stored in an HTTP-only cookie named `northstar_session`.

## Main API routes

All JSON under `/api/...`. Authenticated routes expect the session cookie.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Body `{ email, password }` → `{ user, message }` + sets cookie |
| `POST` | `/api/auth/logout` | Clears session cookie |
| `GET` | `/api/auth/me` | Current user, linked employee, demo account hints |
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
- SQLite database at `data/hrms.sqlite` (created and seeded on first server start)

## Vercel deployment

Vercel uses a temporary SQLite file under `/tmp` so serverless API routes can start. Temporary files can be discarded between instances or deployments, so this is suitable for a demo only. Use a persistent hosted database before storing real HR or payroll data.
