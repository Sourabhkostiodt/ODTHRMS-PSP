import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import {
  canEditUsers,
  canManageUsers,
  roleIdsOf,
} from "@/lib/permissions/engine";
import {
  assignManagedRoles,
  createManagedUser,
  listManagedUsersForActor,
  userCanBeEditedBy,
  userDirectoryMeta,
} from "@/lib/users";
import { DEMO_PASSWORD, isDemoLoginEnabled } from "@/lib/session";
import type { UserRole } from "@/lib/types";

function hasEmployeeLink(employeeId: string | null | undefined) {
  return Boolean(employeeId?.trim());
}

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const roleIds = roleIdsOf(auth.user);
  if (!canManageUsers(roleIds)) {
    return jsonError(403, "FORBIDDEN", "You do not have access to Administration.");
  }

  const canEdit = canEditUsers(roleIds);
  const data = listManagedUsersForActor(auth.user).map((user) => ({
    ...user,
    canEditRoles: canEdit && userCanBeEditedBy(auth.user, user),
  }));

  return jsonOk({
    data,
    meta: {
      ...userDirectoryMeta(auth.user),
      canEdit,
    },
  });
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const roleIds = roleIdsOf(auth.user);
  if (!canEditUsers(roleIds)) {
    return jsonError(403, "FORBIDDEN", "You can view users but cannot change roles.");
  }

  let body: {
    action?: string;
    name?: string;
    email?: string;
    phone?: string;
    role?: UserRole;
    roles?: UserRole[];
    employeeId?: string | null;
    userId?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    if (body.action === "assign_role" || body.action === "assign_roles") {
      if (!body.userId) {
        return jsonError(400, "VALIDATION_ERROR", "userId is required.");
      }
      const roles =
        body.roles?.length ? body.roles : body.role ? [body.role] : [];
      const user = assignManagedRoles(auth.user, {
        userId: body.userId,
        roles,
      });
      return jsonOk({ user, message: "Roles updated." });
    }

    const user = createManagedUser(auth.user, {
      name: body.name ?? "",
      email: body.email ?? "",
      phone: body.phone ?? "",
      role: body.role,
      roles: body.roles,
      employeeId: body.employeeId,
    });
    const roleText = user.roleLabels.join(" + ");
    const loginHint = isDemoLoginEnabled()
      ? ` They can sign in with ${user.email} and password “${DEMO_PASSWORD}”.`
      : " They can activate this account from the login page with their work email.";
    const created = hasEmployeeLink(body.employeeId)
      ? "User created and linked to the existing employee."
      : "User created and added to the employee directory. Set their salary under Payroll → Salary setup.";
    return jsonOk({
      user,
      message: `${created} Sign-in is ready for ${roleText}.${loginHint}`,
    });
  } catch (error) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      error instanceof Error ? error.message : "Unable to update users.",
    );
  }
}
