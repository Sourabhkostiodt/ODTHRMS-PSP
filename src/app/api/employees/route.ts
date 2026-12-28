import { DEFAULT_COMPANY_ID } from "@/lib/companies";
import { employees, presentEmployee, syncLeaveStatuses } from "@/lib/data";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import {
  canSeeMyTeam,
  canSeePeoplesDirectory,
  isSuperAdmin,
  roleIdsOf,
} from "@/lib/permissions/engine";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  syncLeaveStatuses();

  const roleIds = roleIdsOf(auth.user);
  if (!canSeePeoplesDirectory(roleIds) && !canSeeMyTeam(roleIds)) {
    return jsonError(403, "FORBIDDEN", "You do not have access to the people directory.");
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const department = (searchParams.get("department") ?? "").trim().toLowerCase();

  // Company Admin / HR only see their tenant roster; Super Admin sees all.
  let results = isSuperAdmin(roleIds)
    ? employees
    : employees.filter(
        (employee) =>
          (employee.companyId ?? DEFAULT_COMPANY_ID) ===
          (auth.user.companyId || DEFAULT_COMPANY_ID),
      );
  if (q) {
    results = results.filter((employee) => {
      const manager = employees.find((person) => person.id === employee.managerId);
      const haystack = [
        employee.firstName,
        employee.lastName,
        employee.email,
        employee.employeeCode,
        employee.designation,
        employee.department,
        employee.location,
        employee.grade,
        manager ? `${manager.firstName} ${manager.lastName}` : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }
  if (department) {
    results = results.filter(
      (employee) => employee.department.toLowerCase() === department,
    );
  }

  const sorted = [...results].sort((a, b) => {
    const byFirst = a.firstName.localeCompare(b.firstName);
    return byFirst !== 0 ? byFirst : a.lastName.localeCompare(b.lastName);
  });

  return jsonOk({
    data: sorted.map((employee) => {
      const manager = employees.find((person) => person.id === employee.managerId);
      return {
        ...presentEmployee(employee, auth.user),
        managerName: manager ? `${manager.firstName} ${manager.lastName}` : null,
      };
    }),
    meta: {
      total: sorted.length,
      departments: [...new Set(results.map((employee) => employee.department))].sort(),
    },
  });
}
