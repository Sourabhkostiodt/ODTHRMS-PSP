import { DEFAULT_COMPANY_ID, findCompany } from "@/lib/companies";
import { COMPANY, employees, findEmployee } from "@/lib/data";
import { isSuperAdmin, roleIdsOf } from "@/lib/permissions/engine";
import type { AuthUser, CompanyProfile, Employee } from "@/lib/types";

/**
 * Tenant isolation. Every company is its own tenant: a Company Admin, HR Head, Payroll
 * Admin etc. only ever works with people and records of their own company. Only the
 * platform Super Admin crosses company lines. Roles decide WHAT a person may do; the
 * tenant decides WHOSE data it applies to. Check both.
 */
type Viewer = Pick<AuthUser, "role" | "roles" | "companyId"> &
  Partial<Pick<AuthUser, "employeeId">>;

export function isPlatformViewer(viewer: Viewer): boolean {
  return isSuperAdmin(roleIdsOf(viewer));
}

export function viewerCompanyId(viewer: Pick<AuthUser, "companyId">): string {
  return viewer.companyId || DEFAULT_COMPANY_ID;
}

export function employeeCompanyId(employee: Pick<Employee, "companyId">): string {
  return employee.companyId || DEFAULT_COMPANY_ID;
}

export function canAccessCompany(viewer: Viewer, companyId: string | null | undefined): boolean {
  if (isPlatformViewer(viewer)) return true;
  return viewerCompanyId(viewer) === (companyId || DEFAULT_COMPANY_ID);
}

/** True when the viewer is allowed to touch this employee at all (own record always). */
export function canAccessEmployee(viewer: Viewer, employeeId: string | null | undefined): boolean {
  if (!employeeId) return false;
  if (viewer.employeeId && viewer.employeeId === employeeId) return true;
  const employee = findEmployee(employeeId);
  if (!employee) return false;
  return canAccessCompany(viewer, employeeCompanyId(employee));
}

/** Legal header printed on payslips: the employee's own company, not the platform default. */
export function companyProfileFor(companyId: string | null | undefined): CompanyProfile {
  const id = companyId || DEFAULT_COMPANY_ID;
  if (id === DEFAULT_COMPANY_ID) return COMPANY;
  const company = findCompany(id);
  if (!company) return COMPANY;
  return { legalName: company.legalName, address: company.location, cin: "—", tan: "—" };
}

export function tenantEmployees(viewer: Viewer): Employee[] {
  if (isPlatformViewer(viewer)) return employees;
  const companyId = viewerCompanyId(viewer);
  return employees.filter((employee) => employeeCompanyId(employee) === companyId);
}
