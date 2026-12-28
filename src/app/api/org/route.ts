import { addEmployee, assignManager, findEmployee } from "@/lib/data";
import { openJoinerOnboarding } from "@/lib/modules";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { viewerCompanyId } from "@/lib/tenant";
import { addDenied, buildOrgForest, moveDenied, presentOrg } from "@/lib/people";
import {
  canEditOrgChart,
  canSeeOrgChart,
  roleIdsOf,
} from "@/lib/permissions/engine";

function chartFor(viewer: Parameters<typeof presentOrg>[1]) {
  const roleIds = roleIdsOf(viewer);
  return {
    roots: presentOrg(buildOrgForest(viewer), viewer),
    viewer: {
      employeeId: viewer.employeeId,
      role: viewer.role,
      roles: viewer.roles,
      canEdit: canEditOrgChart(roleIds),
    },
  };
}

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!canSeeOrgChart(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "You do not have access to the org chart.");
  }
  return jsonOk(chartFor(auth.user));
}

export async function PATCH(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!canEditOrgChart(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "You can view the org chart but cannot change reporting lines.");
  }

  const body = (await request.json().catch(() => null)) as {
    employeeId?: string;
    managerId?: string | null;
  } | null;
  const employeeId = body?.employeeId?.trim() ?? "";
  const managerId = body?.managerId ? body.managerId : null;
  if (!employeeId) {
    return jsonError(400, "INVALID", "Choose a person to move.");
  }
  if (managerId !== null && typeof managerId !== "string") {
    return jsonError(400, "INVALID", "Choose a manager on the chart.");
  }

  const denied = moveDenied(auth.user, employeeId, managerId);
  if (denied) return jsonError(403, "FORBIDDEN", denied);

  const result = assignManager(employeeId, managerId);
  if (!result.ok) return jsonError(400, "INVALID", result.message);

  const manager = managerId ? findEmployee(managerId) : null;
  return jsonOk({
    ...chartFor(auth.user),
    message: manager
      ? `${result.employee.firstName} ${result.employee.lastName} now reports to ${manager.firstName} ${manager.lastName}.`
      : `${result.employee.firstName} ${result.employee.lastName} now sits at the top of the chart.`,
  });
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!canEditOrgChart(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "You can view the org chart but cannot add people.");
  }

  const body = (await request.json().catch(() => null)) as {
    firstName?: string;
    lastName?: string;
    designation?: string;
    department?: string;
    managerId?: string | null;
    location?: string;
  } | null;

  const firstName = body?.firstName?.trim() ?? "";
  const lastName = body?.lastName?.trim() ?? "";
  const designation = body?.designation?.trim() ?? "";
  const department = body?.department?.trim() ?? "";
  const managerId = body?.managerId ? body.managerId : null;

  if (!firstName || !lastName || !designation || !department) {
    return jsonError(400, "INVALID", "Name, role, and department are required.");
  }
  if (managerId !== null && typeof managerId !== "string") {
    return jsonError(400, "INVALID", "Choose who they report to.");
  }

  const denied = addDenied(auth.user, managerId);
  if (denied) return jsonError(403, "FORBIDDEN", denied);

  const employee = addEmployee({
    firstName,
    lastName,
    designation,
    department,
    managerId,
    location: body?.location,
    companyId: viewerCompanyId(auth.user),
  });
  openJoinerOnboarding(employee);

  return jsonOk({
    ...chartFor(auth.user),
    message: `${employee.firstName} ${employee.lastName} is on the chart.`,
  });
}
