import { isAdminRole } from "@/lib/roles";
import { employees, findEmployee, presentEmployee } from "@/lib/data";
import { canAccessEmployee, tenantEmployees } from "@/lib/tenant";
import type { AuthUser, Employee, EmployeeRecord } from "@/lib/types";

export function personIsInSubtree(rootId: string, personId: string) {
  if (rootId === personId) return true;
  const seen = new Set<string>();
  let current = findEmployee(personId);
  while (current?.managerId && !seen.has(current.id)) {
    seen.add(current.id);
    if (current.managerId === rootId) return true;
    current = findEmployee(current.managerId);
  }
  return false;
}

export function moveDenied(
  viewer: AuthUser,
  employeeId: string,
  managerId: string | null,
) {
  if (!canAccessEmployee(viewer, employeeId)) return "That person is not in your company.";
  if (managerId && !canAccessEmployee(viewer, managerId)) return "That manager is not in your company.";
  if (isAdminRole(viewer.role, viewer.roles)) return null;
  if (employeeId === viewer.employeeId) {
    return "Rearrange people on your team. Your own manager stays as it is.";
  }
  if (!personIsInSubtree(viewer.employeeId, employeeId)) {
    return "You can only move people in your own org chart.";
  }
  if (!managerId || !personIsInSubtree(viewer.employeeId, managerId)) {
    return "Drop them on yourself or someone who already reports up to you.";
  }
  return null;
}

export function addDenied(viewer: AuthUser, managerId: string | null) {
  if (managerId && !canAccessEmployee(viewer, managerId)) return "That manager is not in your company.";
  if (isAdminRole(viewer.role, viewer.roles)) return null;
  if (!managerId || !personIsInSubtree(viewer.employeeId, managerId)) {
    return "New people on your chart need to report to you or someone on your team.";
  }
  return null;
}

export type OrgNode = {
  employee: Employee;
  reports: OrgNode[];
};

export type OrgRecord = {
  employee: EmployeeRecord;
  reports: OrgRecord[];
};

export function directReports(managerId: string) {
  return employees
    .filter((employee) => employee.managerId === managerId)
    .sort((a, b) => a.firstName.localeCompare(b.firstName));
}

export function reportingChain(employeeId: string) {
  const chain: Employee[] = [];
  let current = findEmployee(employeeId);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current);
    current = current.managerId ? findEmployee(current.managerId) : null;
  }
  return chain;
}

export function buildOrgForest(viewer: AuthUser): OrgNode[] {
  const children = new Map<string | null, Employee[]>();
  for (const employee of tenantEmployees(viewer)) {
    const list = children.get(employee.managerId) ?? [];
    list.push(employee);
    children.set(employee.managerId, list);
  }
  for (const list of children.values()) {
    list.sort((a, b) => a.firstName.localeCompare(b.firstName));
  }
  const walk = (employee: Employee): OrgNode => ({
    employee,
    reports: (children.get(employee.id) ?? []).map(walk),
  });
  return (children.get(null) ?? []).map(walk);
}

export function presentOrg(nodes: OrgNode[], viewer: AuthUser): OrgRecord[] {
  return nodes.map((node) => ({
    employee: presentEmployee(node.employee, viewer),
    reports: presentOrg(node.reports, viewer),
  }));
}
