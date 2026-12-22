import {
  findEmployee,
  presentEmployee,
  updateEmployeeProfile,
  type EmployeeProfilePatch,
} from "@/lib/data";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { directReports, reportingChain } from "@/lib/people";
import { canAccessEmployee } from "@/lib/tenant";
import {
  canSeeMyTeam,
  canSeeOrgChart,
  canSeePeoplesDirectory,
  roleIdsOf,
} from "@/lib/permissions/engine";
import {
  findAccountByEmployeeId,
  syncExtraLoginIdentity,
} from "@/lib/users";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const roleIds = roleIdsOf(auth.user);
  const isSelf = auth.user.employeeId === id;
  if (
    !isSelf &&
    !canSeePeoplesDirectory(roleIds) &&
    !canSeeMyTeam(roleIds) &&
    !canSeeOrgChart(roleIds)
  ) {
    return jsonError(403, "FORBIDDEN", "You do not have access to this employee record.");
  }

  const employee = findEmployee(id);
  // Other companies' people look exactly like people that do not exist.
  if (!employee || !canAccessEmployee(auth.user, id)) {
    return jsonError(404, "NOT_FOUND", "Employee not found.");
  }

  const manager = employee.managerId ? findEmployee(employee.managerId) : null;

  return jsonOk({
    data: presentEmployee(employee, auth.user),
    manager: manager ? presentEmployee(manager, auth.user) : null,
    reports: directReports(employee.id).map((person) =>
      presentEmployee(person, auth.user),
    ),
    chain: reportingChain(employee.id).map((person) =>
      presentEmployee(person, auth.user),
    ),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await simulateLatency(160);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const isSelf = auth.user.employeeId === id;

  // Self-service: every signed-in user may update their own contact/personal fields.
  if (!isSelf) {
    return jsonError(
      403,
      "FORBIDDEN",
      "You can only update your own profile details.",
    );
  }

  let body: EmployeeProfilePatch;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    const employee = updateEmployeeProfile(id, body);
    syncExtraLoginIdentity(id);

    const linked = findAccountByEmployeeId(id);
    const sessionUser = linked
      ? {
          ...linked,
          name: `${employee.firstName} ${employee.lastName}`.trim(),
          phone: employee.phone,
        }
      : {
          ...auth.user,
          name: `${employee.firstName} ${employee.lastName}`.trim(),
          phone: employee.phone,
        };

    return jsonOk({
      data: presentEmployee(employee, sessionUser),
      user: sessionUser,
      message: "Profile updated.",
    });
  } catch (error) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      error instanceof Error ? error.message : "Unable to update profile.",
    );
  }
}
