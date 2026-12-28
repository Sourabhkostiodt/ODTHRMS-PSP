# Companies, admin roles and company isolation

Every company is its own tenant. **Roles decide what a person may do; the company decides whose data it applies to.** A Company Admin, HR Head or Payroll Admin only ever sees and changes people and records of their own company. Only the platform **Super Admin** works across companies.

## Demo companies and logins

Demo mode: `next dev`, or any deployment without Supabase Auth configured. Password for every demo login is shown on the login page (`password`). Pick the company with `?company=<slug>` on the login URL, or use the quick-pick list.

| Company | Slug | Domain |
| --- | --- | --- |
| Orange Star (Orange Data Tech) | `orange-data-tech` | `orangedatatech.com` |
| Northpeak | `northpeak-systems` | `northpeak.demo` |
| Brightwave | `brightwave-labs` | `brightwave.demo` |

### Northpeak (20 people)

| Person | Role(s) |
| --- | --- |
| rahul.kulkarni | Company Admin |
| kavya.deshmukh | HR Head |
| sneha.joshi | HR Manager + Employee |
| vikram.bhosale | Payroll Admin + Employee |
| anita.pawar | Payroll Approver + Employee |
| sanjay.more | Finance Manager + Employee |
| neha.kale | IT Admin + Employee |
| amit.jadhav | Department Head + Employee |
| pooja.shinde | Reporting Manager + Employee |
| nikhil.patwardhan | Team Lead + Employee |
| rohit.gaikwad | Recruiter + Employee |
| meghna.deshpande | Compliance Officer + Employee |
| ritu.salvi | Performance Manager + Employee |
| shweta.desai | HR Executive + Attendance Admin + Employee |
| divya.rao | Expense Approver + Employee |
| arjun.patil, tanmay.chavan, isha.naik, yash.wagh, karan.sawant | Employee |

### Brightwave (19 people)

| Person | Role(s) |
| --- | --- |
| meera.iyer | Company Admin |
| suresh.nair | HR Head + Employee |
| lakshmi.reddy | HR Executive + Employee |
| arvind.kumar | Payroll Admin + Employee |
| deepa.menon | Payroll Approver + Employee |
| harish.gowda | Finance Manager + Employee |
| kiran.rao | IT Admin + Employee |
| divya.bhat | Department Head + Employee |
| naveen.shetty | Reporting Manager + Employee |
| pallavi.hegde | Team Lead + Employee |
| nisha.joseph | Attendance Admin + Employee |
| preeti.kamath | Compliance Officer + Employee |
| rakesh.pai | Auditor + Employee |
| tarun.rao | Helpdesk Admin + Employee |
| rohan.shetty, sandeep.murthy, ananya.krishnan, varun.prabhu, mohan.das | Employee |

### Orange Star (38 people)

The original 27 plus 10 more (and Gaurav Yadav, added through Users & roles): HR Business Partner (anjali.verma), Attendance Admin (rajat.saxena), Performance Manager (kritika.bansal), Compensation Specialist (mohit.agrawal), Expense Approver (ritu.chouhan), Helpdesk Admin (deepak.rathore), Recruitment Coordinator (pallavi.tiwari) and three employees (nitin.solanki, komal.jain, arpit.goyal).

Every person has their own employee record, so they appear in the company's employee list, org chart, My Team and payroll.

## Logins created in Users & roles

Creating a user also creates their sign-in. In demo mode they sign in with the work email and password `password`, and they appear in the login page quick-pick list. The menu, pages and actions use **every** assigned role together: Employee + Performance Manager sees employee self-service and the performance pages. A page outside those roles shows "This page is not part of your roles". The sidebar and profile menu list every assigned role.

## IT equipment

Each company has one **IT Admin**. Only that role manages company equipment: add, assign, return, repair, edit device details, and ask an employee to update device details. The Assets page lists every employee with their assigned devices. IT Admin can save serial, model, OS, and notes on assigned gear and on spare stock before or during assignment. Employees see their own equipment and get a notification when IT asks them to update device details.

## Leave: who can do what

The Leave page shows only the tabs a person can use. The rules live in `src/lib/leave-access.ts` and `src/lib/permissions/engine.ts`, and the menu, page, API and notifications all use them.

| Tab | Who gets it |
| --- | --- |
| Apply leave | Everyone with My Workspace self-service or `leave.create`. This includes managers, admins and IT without a separate Employee role. A login that is only Auditor is read-only. |
| My requests | Everyone who can open Leave. A pending request can be cancelled only by the person who made it. |
| Approvals | Anyone who approves for at least one person, even when nothing is waiting. |

A pending request can be approved or rejected by:

- the person's direct manager, whatever roles that manager holds;
- a role with `leave.approve`, inside that role's own scope: HR Head, HR Manager and Leave Administrator (company), Department Head and HR Business Partner (department), Team Lead (department), Reporting Manager (direct reports), Branch HR (location);
- Company Admin, only when the person has no manager.

Nobody can decide their own leave. Seeing the company leave register (for example Payroll Admin or HR Executive) does not allow approving it.

`node scripts/verify-leave.mjs <server URL>` runs apply, approve, reject and cancel for every demo login. It writes leave requests, so use a server with throwaway storage.

## How isolation is enforced

`src/lib/tenant.ts` is the single place that answers "may this viewer touch this person?":

- `canAccessEmployee(viewer, employeeId)` — own record, or same company, or Super Admin.
- `tenantEmployees(viewer)` — the employees a viewer may list.
- `viewerCompanyId(viewer)` — the viewer's company (default Orange Star).

It is applied to every place data is listed or fetched by id: employee list and detail, org chart (view, move, add), My Team calendar, leave and attendance (lists and approvals), payslips and payroll totals, documents (list, open, upload, review, delete), performance (KRAs, 1:1s, skills, growth plans), praise, notifications and the announcements feed. Other companies' records look exactly like records that do not exist (404). Payroll runs, salary setup and ACH settings were already scoped by company.

Private employee fields (PAN, bank, salary and so on) are only unlocked by an admin role inside the same company, or for your own record.

### Privilege rules

- You can only grant roles **below your own level**. Company Admin cannot grant Company Admin or Super Admin.
- You can only manage users of your own company, and only accounts below your own level.
- A new login can only be linked to an employee of your own company.
- Maker–checker pairs cannot sit with one person (Payroll Admin with Payroll Approver or Finance Manager; Compensation Specialist with Payroll Approver or Finance Manager). See [payroll.md](payroll.md).

## Verifying

With the dev server running:

```
node scripts/verify-tenants.mjs
```

It signs in as the new roles in all three companies and checks that no endpoint returns another company's data, that direct id access across companies is refused, that role gates hold and that privileges cannot be escalated.

## Notes for developers

- New seed people live in `src/lib/tenant-people.ts`. A database saved before they were added gets the missing seed people merged in on load; nothing already saved is changed.
- Saving to SQLite now writes only what changed, inside one transaction, and each server copy reloads when another copy saved newer data. That removed lost updates between routes and made requests much faster.
