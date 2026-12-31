# Roles available in this application

This application has **16 roles**. Each role below lists the module permissions it holds. A person may hold several roles; access is the union of those grants.

Actions are view, create, edit, delete, approve, reject, export, import, and configure. Scope is how wide the role can see: own, reporting, team, department, location, entity, or organization.

These pairs cannot be combined:
- `payroll_admin` + `payroll_approver` (prepares and approves payroll)
- `payroll_admin` + `finance_manager` (prepares and approves payroll)

This file is generated from the live permission catalog. Rebuild with `npm run docs`.

## 1. Super Admin

- Id: `super_admin`
- Kind: system
- Rank: 100
- Purpose: Platform control — companies, users, and system configuration.
- Permissions:
  - **Dashboard**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view, export (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view, export (scope: organization)
  - **Workflows**: view, configure (scope: organization)
  - **Administration**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Audit Logs**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)

## 2. Company Admin

- Id: `company_admin`
- Kind: system
- Rank: 95
- Purpose: Tenant admin — users, policies, workflows, and org oversight. Day-to-day HR ops stay with HR Head.
- Permissions:
  - **Dashboard**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Time & Attendance**: view, export, configure (scope: organization)
  - **Leave Management**: view, export, configure (scope: organization)
  - **Payroll**: view (scope: organization)
  - **Assets**: view (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view, export, configure (scope: organization)
  - **Workflows**: view, configure (scope: organization)
  - **Administration**: view, create, edit, configure (scope: organization)
  - **Audit Logs**: view, export (scope: organization)

## 3. HR Head

- Id: `hr_head`
- Kind: system
- Rank: 90
- Purpose: HR leadership — people, hiring, leave, performance, and employee services across the company.
- Permissions:
  - **Dashboard**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Recruitment**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Onboarding**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Time & Attendance**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Leave Management**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Payroll**: view (scope: organization)
  - **Expenses & Claims**: view, create, edit, export, import (scope: organization)
  - **Performance**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Learning & Development**: view, create, edit, export, import (scope: organization)
  - **Helpdesk**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Engagement**: view, create, edit, export, import (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view (scope: organization)
  - **Administration**: view, create, edit (scope: organization)

## 4. Payroll Admin

- Id: `payroll_admin`
- Kind: system
- Rank: 88
- Purpose: Payroll preparation and processing (maker).
- Permissions:
  - **Dashboard**: view, create, edit, export, import (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: organization)
  - **Time & Attendance**: view (scope: organization)
  - **Leave Management**: view (scope: organization)
  - **Payroll**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view, create, edit, export, import (scope: organization)
  - **Audit Logs**: view (scope: organization)

## 5. Payroll Approver

- Id: `payroll_approver`
- Kind: system
- Rank: 87
- Purpose: Payroll validation and approval (checker).
- Permissions:
  - **Dashboard**: view (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: organization)
  - **Payroll**: view, approve, reject, export (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view (scope: organization)
  - **Audit Logs**: view (scope: organization)

## 6. Finance Manager

- Id: `finance_manager`
- Kind: system
- Rank: 86
- Purpose: Payroll financial review and payment authorization.
- Permissions:
  - **Dashboard**: view (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: organization)
  - **Time & Attendance**: view, create (scope: own)
  - **Leave Management**: view, create (scope: own)
  - **Payroll**: view, approve, export (scope: organization)
  - **Expenses & Claims**: view, approve, reject, export (scope: organization)
  - **Assets**: view (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view (scope: organization)
  - **Audit Logs**: view (scope: organization)

## 7. HR Manager

- Id: `hr_manager`
- Kind: system
- Rank: 85
- Purpose: HR operations and employee lifecycle.
- Permissions:
  - **Dashboard**: view, create, edit, export, import (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view, create, edit, export, import (scope: organization)
  - **Recruitment**: view, create, edit, export, import (scope: organization)
  - **Onboarding**: view, create, edit, export, import (scope: organization)
  - **Time & Attendance**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Leave Management**: view, create, edit, approve, reject, export (scope: organization)
  - **Expenses & Claims**: view, approve, reject (scope: organization)
  - **Performance**: view, create, edit, export, import (scope: organization)
  - **Learning & Development**: view (scope: organization)
  - **Assets**: view (scope: organization)
  - **Helpdesk**: view, create, edit, export, import (scope: organization)
  - **Engagement**: view, create, edit, export, import (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view (scope: organization)

## 8. HR Executive

- Id: `hr_executive`
- Kind: system
- Rank: 80
- Purpose: Employee records, documents, and HR requests.
- Permissions:
  - **Dashboard**: view (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view, create, edit, export, import (scope: organization)
  - **Onboarding**: view, create, edit, export, import (scope: organization)
  - **Time & Attendance**: view, create, edit, export, import (scope: organization)
  - **Leave Management**: view, create, edit, export, import (scope: organization)
  - **Assets**: view (scope: organization)
  - **Helpdesk**: view, create, edit, export, import (scope: organization)
  - **Reports & Analytics**: view (scope: organization)

## 9. Compliance Officer

- Id: `compliance_officer`
- Kind: system
- Rank: 78
- Purpose: Statutory and compliance monitoring.
- Permissions:
  - **Dashboard**: view (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: organization)
  - **Payroll**: view (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Audit Logs**: view, export (scope: organization)

## 10. Recruiter

- Id: `recruiter`
- Kind: system
- Rank: 75
- Purpose: Hiring and candidate management.
- Permissions:
  - **Dashboard**: view (scope: own)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: organization)
  - **Recruitment**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Onboarding**: view, create, edit, export, import (scope: organization)
  - **Reports & Analytics**: view (scope: organization)

## 11. IT Admin

- Id: `it_admin`
- Kind: system
- Rank: 72
- Purpose: Assets, devices, and access management.
- Permissions:
  - **Dashboard**: view (scope: organization)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: organization)
  - **Assets**: view, create, edit, delete, approve, reject, export, import, configure (scope: organization)
  - **Administration**: view, edit (scope: organization)
  - **Audit Logs**: view (scope: organization)

## 12. Department Head

- Id: `department_head`
- Kind: system
- Rank: 70
- Purpose: Department-level management and approvals.
- Permissions:
  - **Dashboard**: view (scope: department)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: department)
  - **Recruitment**: view, create (scope: department)
  - **Time & Attendance**: view, approve, reject (scope: department)
  - **Leave Management**: view, approve, reject (scope: department)
  - **Expenses & Claims**: view, approve, reject (scope: department)
  - **Performance**: view, create, edit, export, import (scope: department)
  - **Reports & Analytics**: view, export (scope: department)

## 13. Reporting Manager

- Id: `reporting_manager`
- Kind: system
- Rank: 65
- Purpose: Direct team management and approvals.
- Permissions:
  - **Dashboard**: view (scope: reporting)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: reporting)
  - **Time & Attendance**: view, approve, reject (scope: reporting)
  - **Leave Management**: view, approve, reject (scope: reporting)
  - **Expenses & Claims**: view, approve, reject (scope: reporting)
  - **Performance**: view, create, edit, export, import (scope: reporting)
  - **Reports & Analytics**: view (scope: reporting)

## 14. Team Lead

- Id: `team_lead`
- Kind: system
- Rank: 60
- Purpose: Assigned team operations and light approvals.
- Permissions:
  - **Dashboard**: view (scope: team)
  - **My Workspace**: view, create, edit, export, import (scope: own)
  - **Peoples**: view (scope: team)
  - **Time & Attendance**: view, approve, reject (scope: team)
  - **Leave Management**: view, approve, reject (scope: team)
  - **Performance**: view (scope: team)

## 15. Auditor

- Id: `auditor`
- Kind: system
- Rank: 50
- Purpose: Read-only audit and compliance access.
- Permissions:
  - **Dashboard**: view (scope: organization)
  - **My Workspace**: view (scope: own)
  - **Peoples**: view (scope: organization)
  - **Payroll**: view (scope: organization)
  - **Reports & Analytics**: view, export (scope: organization)
  - **Compliance**: view (scope: organization)
  - **Administration**: view (scope: organization)
  - **Audit Logs**: view, export (scope: organization)

## 16. Employee

- Id: `employee`
- Kind: system
- Rank: 10
- Purpose: Personal employee self-service (ESS).
- Permissions:
  - **Dashboard**: view (scope: own)
  - **My Workspace**: view, create, edit (scope: own)
  - **Peoples**: view (scope: organization)
  - **Onboarding**: view, edit (scope: own)
  - **Time & Attendance**: view, create (scope: own)
  - **Leave Management**: view, create (scope: own)
  - **Payroll**: view (scope: own)
  - **Expenses & Claims**: view, create (scope: own)
  - **Performance**: view, edit (scope: own)
  - **Learning & Development**: view, edit (scope: own)
  - **Assets**: view, edit (scope: own)
  - **Helpdesk**: view, create (scope: own)

