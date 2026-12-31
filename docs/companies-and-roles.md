# Companies, admin roles and company isolation

Every company is its own tenant. **Roles decide what a person may do; the company decides whose data it applies to.** A Company Admin, HR Head or Payroll Admin only ever sees and changes people and records of their own company. Only the platform **Super Admin** works across companies.

The complete list of roles available in this application, and the permissions each role holds, is in [roles-and-permissions.md](roles-and-permissions.md) and in the app guide at `/docs` under **Roles available in this application**.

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
| ritu.salvi | HR Head + Employee |
| shweta.desai | HR Manager + Employee |
| divya.rao | Department Head + Employee |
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
| nisha.joseph | HR Manager + Employee |
| preeti.kamath | Compliance Officer + Employee |
| rakesh.pai | Auditor + Employee |
| tarun.rao | HR Head + Employee |
| rohan.shetty, sandeep.murthy, ananya.krishnan, varun.prabhu, mohan.das | Employee |

### Orange Star (38 people)

The original 27 plus 10 more (and Gaurav Yadav, added through Users & roles): HR Manager + Employee (anjali.verma, rajat.saxena), HR Head + Employee (kritika.bansal, deepak.rathore), Payroll Admin + Employee (mohit.agrawal), Department Head + Employee (ritu.chouhan), Recruiter + Employee (pallavi.tiwari) and three employees (nitin.solanki, komal.jain, arpit.goyal).

Every person has their own employee record, so they appear in the company's employee list, org chart, My Team and payroll.

## Logins created in Users & roles

Creating a user also creates their sign-in. In demo mode they sign in with the work email and password `password`, and they appear in the login page quick-pick list. The menu, pages and actions use **every** assigned role together: Employee + HR Head sees employee self-service and the HR pages. A page outside those roles shows "This page is not part of your roles". The sidebar and profile menu list every assigned role.

The application has **16 roles**. Custom templates that repeated a system role's permissions were removed. A saved login that still names a retired role is rewritten onto the role that now owns that work: Attendance Administrator to HR Manager, Leave Administrator and Performance Manager and Helpdesk Administrator to HR Head, Recruitment Coordinator to Recruiter, Expense Approver to Department Head, Branch HR to HR Executive, HR Business Partner to HR Manager, Compensation Specialist to Payroll Admin.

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
- a role with `leave.approve`, inside that role's own scope: HR Head and HR Manager (company), Department Head (department), Team Lead (department), Reporting Manager (direct reports);
- Company Admin, only when the person has no manager.

Nobody can decide their own leave. Seeing the company leave register (for example Payroll Admin or HR Executive) does not allow approving it.

`node scripts/verify-leave.mjs <server URL>` runs apply, approve, reject and cancel for every demo login. It writes leave requests, so use a server with throwaway storage.

## Workplace scenarios

Open the app at `http://localhost:3847`. `0.0.0.0` is only the server bind address and the browser cannot open it.

`/workplace` holds the flows that sit beside leave and payroll. Every record is stored with the other HR data and stays inside the signed-in company. The page lists the role, demo login, and steps for each check. Password is `password`.

| Scenario | Role that checks it |
| --- | --- |
| Selfie and geofence | Employee clocks in. HR Manager or HR Head saves the office policy. |
| Shifts and overtime | HR Manager assigns the shift. Reporting Manager approves overtime. |
| Leave policy | HR Head or HR Manager saves the policy. |
| Statutory returns | Payroll Admin or Compliance Officer generates and files the return. |
| Tax and Form 16 | Employee submits. Payroll Admin verifies. |
| Loans | Employee requests. Finance Manager approves. |
| Exit and full and final | Employee requests. HR clears HR, IT Admin clears IT, Finance Manager clears finance. HR or Payroll Admin settles. |
| Hiring through offer | Recruiter issues and accepts the offer. |
| 360 reviews | HR Head or HR Manager opens the cycle. Each reviewer submits a score. |
| Timesheets | Employee logs hours. Reporting Manager approves. |
| Leave groups and encashment | HR Head saves office or field policy. Employee requests encashment. Payroll Admin approves. |
| Device punch and shift rotation | HR Manager records the device punch and assigns the rotation. Employee shares a field location. |
| Form 24Q and letters | Payroll Admin generates Form 24Q. HR issues the letter. Employee signs it. |
| Calibration, 9-box, and PIP | HR Head saves the 9-box. Reporting Manager opens the PIP. |
| Ask HR | Any signed-in employee. |

| Scenario | What works |
| --- | --- |
| Selfie and geofence | Office clock-in and clock-out need a camera selfie and a location inside the company radius. Work from home skips the geofence. HR sets the office point, radius, and whether each check is required. |
| Shifts and overtime | HR adds shifts and assigns them. Hours past the shift become overtime. A manager or HR approves it, and approved overtime is paid on the current payslip. |
| Leave policy | HR sets office and field entitlements, including maternity, paternity, and comp off. Annual accrual writes the full entitlement. Monthly accrual credits one twelfth each month. Maternity leave is for women and paternity leave is for men. |
| Statutory returns | Payroll Admin or the Compliance Officer generates PF, ESI, PT, and TDS files for the month, downloads the CSV, and marks the return filed. |
| Tax and Form 16 | An employee submits 80C, 80D, and rent. Payroll Admin verifies it, payroll tax is recalculated, and Form 16 downloads from the same page. |
| Loans | An employee requests a loan. Finance Manager, Payroll, or HR approves or rejects it. The EMI is deducted on the payslip, and the balance falls when the pay run is released. |
| Exit and full and final | The employee requests exit. HR Head clears HR, IT Admin clears IT, and Finance Manager clears finance. HR or Payroll Admin settles unused leave and salary minus any loan. The person is marked exited and can no longer sign in. |
| Hiring through offer | The Recruiter or HR publishes a job to `/careers`, parses a pasted resume, saves a 1 to 5 scorecard, and issues an offer. Accepting writes the salary from the CTC, creates a login, opens onboarding, and leaves an offer letter on Workplace. |
| 360 reviews | HR opens a cycle. Self, manager, and one peer each submit a score from 1 to 5. The page shows the average and can close the cycle. |
| Timesheets | People log hours on a project. A manager approves the entry. HR or Payroll Admin sets the hourly rate. Utilisation shows approved hours and billed value for the people the viewer can see. |
| Leave encashment | An employee requests earned-leave encashment within the policy limit. HR or Payroll Admin approves it, the balance falls, and the amount is paid on this month's payslip. |
| Device punch and rotation | HR records a biometric device punch without a selfie. A weekly rotation cycles the assigned shifts. An employee can share a field location from Attendance or Workplace. |
| Form 24Q and letters | Payroll Admin or the Compliance Officer generates a quarterly Form 24Q CSV and marks it filed. HR issues an experience letter, or a relieving letter after exit. The employee types their name to sign. Tax verification needs a proof note when 80C, 80D, or rent is declared. |
| Calibration and PIP | HR places a person on the 9-box. The manager or HR opens a PIP with a goal and closes it later. |
| Mobile | The site can be installed from the browser. Pages stay usable on a phone-width screen. Demo OTP sign-in works while demo login is on. |
| SSO | Google sign-in starts when Supabase Auth is configured and the Google email matches an HRMS login. |
| Ask HR | A question about leave, attendance, payroll, encashment, letters, PIP, Form 24Q, or people is answered from the signed-in person's live records. |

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
- Maker–checker pairs cannot sit with one person (Payroll Admin with Payroll Approver or Finance Manager). See [payroll.md](payroll.md).

## Verifying

With the dev server running:

```
node scripts/verify-tenants.mjs
```

It signs in as the new roles in all three companies and checks that no endpoint returns another company's data, that direct id access across companies is refused, that role gates hold and that privileges cannot be escalated.

## Notes for developers

- New seed people live in `src/lib/tenant-people.ts`. A database saved before they were added gets the missing seed people merged in on load; nothing already saved is changed.
- Saving to SQLite now writes only what changed, inside one transaction, and each server copy reloads when another copy saved newer data. That removed lost updates between routes and made requests much faster.
