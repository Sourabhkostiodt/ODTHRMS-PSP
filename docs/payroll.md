# Payroll: salary verification, pay runs and ACH

This document describes how salaries are configured and verified, how a pay run is released, and how the bank (ACH) file is produced. Everything follows **maker–checker**: the person who prepares something can never be the person who approves it.

## Roles

| Role | Salary setup | Pay run | Notes |
| --- | --- | --- | --- |
| Payroll Admin | Propose changes | Prepare, generate ACH, mark sent, set up bank details, cancel | Maker. Has full payroll rights but cannot approve a run or salary it prepared |
| Compensation Specialist | Propose changes | – | Maker for salary structures only |
| Payroll Approver | Approve / reject changes, verify salaries | Approve, release, generate ACH, mark sent | Checker |
| Finance Manager | Approve / reject changes, verify salaries | Approve, release, generate ACH, mark sent | Checker |
| HR Head, Company Admin, Auditor, Compliance Officer | View only | View only | Read access |
| Employee | – | – | Sees own payslips |

Permissions come from `src/lib/permissions/catalog.ts` (`payroll` module). Access helpers live in `src/lib/payroll-access.ts`.

### One person, several roles

Payroll staff are employees too, so a login can hold more than one role. For example Piyush Bijwey is **Payroll Admin + Employee**: payroll duties from the first role, and his own payslips, leave and attendance from the second. Permissions from all of a person's roles are combined. The highest-ranked role is shown as the primary one, and all roles appear in the profile menu and in **Administration → Users & roles**.

Assign roles in **Users & roles → Roles** (HR Head, Company Admin or Super Admin). Two safeguards apply:

| Safeguard | Rule |
| --- | --- |
| Conflicting roles | One person cannot be both Payroll Admin and Payroll Approver, or Payroll Admin and Finance Manager, or Compensation Specialist and Payroll Approver / Finance Manager. The picker greys these out and the API refuses them |
| Own salary | Anyone who is also an employee cannot propose, approve, reject or verify a change to their own salary. **Verify all** skips their own row. Another payroll colleague has to do it |

The conflict list is `ROLE_CONFLICTS` in `src/lib/permissions/catalog.ts`.

## 1. Salary setup and verification

Open **Payroll → Salary setup**. The table is scoped to your company and lists every employee with their basic, HRA, special allowance, TDS, professional tax and net pay.

Each salary has a verification state:

| State | Meaning |
| --- | --- |
| Unverified | Nobody has confirmed this salary yet. Blocks pay run approval |
| Changed | A pending revision exists. Blocks pay run approval |
| Verified | A checker confirmed it. Shows who and when |

### Change a salary

```
Maker proposes  ->  Revision is "pending"  ->  Checker approves or rejects
                                                  |                 |
                                    salary updated + verified   unchanged (note required)
```

Rules enforced by `src/lib/salary-structures.ts`:

- Amounts are whole numbers between 0 and 10,000,000; basic must be above 0; professional tax is at most 1,000; net pay must be above 0.
- A reason of at least 5 characters and an effective month (`YYYY-MM`) are required.
- One pending revision per employee; a no-op change is rejected.
- The approver must be a different person from the proposer. A rejection needs a note.
- A change cannot take effect in a month that already has a non-cancelled pay run (`MONTH_LOCKED`). Cancel that run first.
- Approving a revision updates payslips from the effective month onward. Earlier months keep their old figures.
- Payslip cycles run from December 2025 through the current month (Asia/Kolkata). When the month changes, the new cycle is added and earlier payslips, pay runs, and ACH files stay on file.

### Verify salaries

A checker can verify one employee, or use **Verify all** to confirm every unchanged salary in the company. Employees with a pending revision must be approved or rejected first.

## 2. Pay run

Open **Payroll → Pay run & ACH**.

```
Draft -> Approved -> ACH generated -> Sent to bank -> Released
   \________ Cancel (before release) ________/
```

| Step | Who (permission) | Checks |
| --- | --- | --- |
| Create (draft) | Maker (`edit`) | One active run per month |
| Approve | Checker (`approve`), not the preparer | Every salary verified, at least one employee with valid bank details |
| Generate ACH | Anyone with `export` | Run is approved, company ACH settings are valid |
| Mark sent | Anyone with `export` | File was generated |
| Release | Checker (`approve`) | File was sent; bank confirmation reference is recorded |
| Cancel | Maker or checker | Not possible once sent to the bank (ask the bank to recall the file) |

Release records the bank confirmation reference and closes the run; it does not change payslip data.

If any salary is unverified, the run shows a hold badge per employee and **Approve pay run** stays disabled (the API also returns `SALARY_NOT_VERIFIED`, HTTP 422).

## 3. ACH (NACHA) file

`src/lib/ach.ts` generates a standard NACHA file: file header (1), batch header (5), one entry detail (6) per employee, batch control (8) and file control (9) padded to a multiple of 10 lines. Each record is 94 characters.

Setup, under **Pay run & ACH → Company bank setup**:

- Company name, ID, originating bank routing number (9 digits, ABA checksum validated) and account number
- Employee routing and account numbers (checking or savings)

Full account numbers are never returned by the API. Previews show masked values and the file is only available from the download route (`GET /api/payroll/runs/[id]/ach`).

> Note: ACH is a US bank format and USD based, while payslips here are in INR. Use this for the bank-file workflow; confirm currency and bank format with your bank before real payments.

## API summary

| Route | Purpose |
| --- | --- |
| `GET /api/payroll/salary` | Salary rows, summary, revisions and your access |
| `POST /api/payroll/salary` | `action`: `propose`, `review`, `verify`, `verify_all` |
| `GET, POST /api/payroll/runs` | List and create pay runs |
| `GET, POST /api/payroll/runs/[id]` | Detail; `action`: `approve`, `generate_ach`, `mark_sent`, `release`, `cancel` |
| `GET /api/payroll/runs/[id]/ach` | Download the `.ach` file |
| `GET, POST /api/payroll/ach/settings` | Company ACH settings |
| `GET, POST /api/payroll/ach/bank` | Employee bank details |
| `POST /api/payroll/ach/sample` | Load sample bank data for testing |

## Tests

```bash
node --experimental-strip-types scripts/verify-ach.mjs
node --no-warnings --import ./scripts/alias-loader.mjs --experimental-strip-types scripts/verify-salary-flow.mjs
```
