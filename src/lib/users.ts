import {
  DEFAULT_COMPANY_ID,
  findCompany,
  listCompanies,
} from "@/lib/companies";
import { rebuildPayslips } from "@/lib/payroll";
import {
  createEmployeeRecord,
  demoAccounts,
  employees,
  findAccountByPhone as findSeedAccountByPhone,
  findEmployee,
} from "@/lib/data";
import { openJoinerOnboarding } from "@/lib/modules";
import { ROLE_CONFLICTS, getRoleDefinition, type RoleId } from "@/lib/permissions/catalog";
import {
  canEditUsers,
  findRoleConflicts,
  isSuperAdmin,
  isValidRoleId,
  primaryRole,
  roleIdsOf,
} from "@/lib/permissions/engine";
import { formatPhone, isValidMobile, phonesMatch } from "@/lib/phone";
import { listAssignableRoles, normalizeUserRoles, roleLabel } from "@/lib/roles";
import type { AuthUser, UserRole } from "@/lib/types";

export type ManagedUser = AuthUser & {
  employeeCode: string | null;
  department: string | null;
  designation: string | null;
  canSignIn: boolean;
  roleLabels: string[];
  companyName: string;
  companyShortName: string;
};

let extraAccounts: AuthUser[] = [];

export function snapshotExtraAccounts() {
  return extraAccounts.map((row) => ({ ...row, roles: [...row.roles] }));
}

export function restoreExtraAccounts(rows: AuthUser[]) {
  extraAccounts = rows.map((row) => ({ ...row, roles: [...(row.roles ?? [])] }));
}

function allAccounts(): AuthUser[] {
  const byEmail = new Map<string, AuthUser>();
  for (const account of [...demoAccounts, ...extraAccounts]) {
    const normalized = {
      ...account,
      ...normalizeUserRoles(account),
    };
    byEmail.set(normalized.email.toLowerCase(), normalized);
  }
  return [...byEmail.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function actorCompanyId(actor: Pick<AuthUser, "companyId">): string {
  return actor.companyId || DEFAULT_COMPANY_ID;
}

export function listManagedUsers(): ManagedUser[] {
  return allAccounts().map((account) => {
    const employee = findEmployee(account.employeeId);
    const companyId = account.companyId || employee?.companyId || DEFAULT_COMPANY_ID;
    const company = findCompany(companyId) ?? findCompany(DEFAULT_COMPANY_ID)!;
    return {
      ...account,
      phone: account.phone || employee?.phone || "",
      companyId,
      employeeCode: employee?.employeeCode ?? null,
      department: employee?.department ?? null,
      designation: employee?.designation ?? null,
      canSignIn: true,
      roleLabels: account.roles.map((role) => roleLabel(role)),
      companyName: company.legalName,
      companyShortName: company.shortName,
    };
  });
}

/** Super Admin sees every tenant; Company Admin / HR only their company. */
export function listManagedUsersForActor(actor: AuthUser): ManagedUser[] {
  const all = listManagedUsers();
  if (isSuperAdmin(roleIdsOf(actor))) return all;
  const companyId = actorCompanyId(actor);
  return all.filter((user) => user.companyId === companyId);
}

function assertSameCompany(actor: AuthUser, targetCompanyId: string) {
  if (isSuperAdmin(roleIdsOf(actor))) return;
  if (actorCompanyId(actor) !== targetCompanyId) {
    throw new Error("You can only manage users inside your own company.");
  }
}

export function findManagedAccount(email: string) {
  return allAccounts().find((account) => account.email.toLowerCase() === email.toLowerCase());
}

/** Seed logins and logins created in Users & roles. */
export function findManagedAccountById(id: string) {
  return allAccounts().find((account) => account.id === id) ?? null;
}

export function listManagedAccounts(): AuthUser[] {
  return allAccounts();
}

export function findManagedAccountByPhone(phone: string): AuthUser | null {
  const seeded = findSeedAccountByPhone(phone);
  if (seeded) return seeded;

  for (const account of allAccounts()) {
    const linked = findEmployee(account.employeeId);
    const candidate = account.phone || linked?.phone || "";
    if (candidate && phonesMatch(candidate, phone)) {
      return { ...account, phone: account.phone || linked?.phone || "" };
    }
  }
  return null;
}

export function resolveManagedLoginByPhone(phone: string): AuthUser | null {
  return findManagedAccountByPhone(phone);
}

function roleRank(roleId: string): number {
  return getRoleDefinition(roleId as RoleId)?.rank ?? 0;
}

/** Highest rank among the actor's assigned roles. */
export function actorPrivilegeRank(actor: AuthUser): number {
  return Math.max(0, ...roleIdsOf(actor).map((role) => roleRank(role)));
}

/**
 * Roles this actor may grant on create / save.
 * Rule: only roles strictly below the actor's privilege rank.
 * Super Admin may grant every role.
 */
export function rolesGrantableBy(actor: AuthUser) {
  const all = listAssignableRoles();
  if (isSuperAdmin(roleIdsOf(actor))) return all;
  const ceiling = actorPrivilegeRank(actor);
  return all.filter((role) => role.rank < ceiling);
}

export function canGrantRole(actor: AuthUser, roleId: string): boolean {
  if (isSuperAdmin(roleIdsOf(actor))) return true;
  return roleRank(roleId) < actorPrivilegeRank(actor);
}

function assertCanEditUsers(actor: AuthUser) {
  const roleIds = roleIdsOf(actor);
  if (!canEditUsers(roleIds)) {
    throw new Error("You can view users but cannot change roles with this account.");
  }
}

function assertAssignableRoles(actor: AuthUser, roles: UserRole[]) {
  const blocked = roles.filter((role) => !canGrantRole(actor, role));
  if (!blocked.length) return;
  const labels = blocked.map((role) => roleLabel(role)).join(", ");
  throw new Error(
    `Your role cannot assign: ${labels}. Only roles below your level can be granted.`,
  );
}

/** A person can hold many roles, but never both sides of a maker-checker pair. */
function assertNoRoleConflicts(roles: UserRole[]) {
  const conflicts = findRoleConflicts(roles);
  if (!conflicts.length) return;
  const text = conflicts
    .map((pair) => `${roleLabel(pair.a)} and ${roleLabel(pair.b)} (${pair.reason})`)
    .join("; ");
  throw new Error(`These roles cannot be held by the same person: ${text}. Give them to two different people.`);
}

/** HR Head / Company Admin cannot rewrite Super Admin (or equal/higher) accounts. */
function assertCanManageTarget(actor: AuthUser, target: AuthUser) {
  if (isSuperAdmin(roleIdsOf(actor))) return;
  const actorRank = actorPrivilegeRank(actor);
  const targetRank = actorPrivilegeRank(target);
  if (targetRank >= actorRank) {
    throw new Error(
      `You cannot change roles for ${target.name} — that account is at or above your privilege level.`,
    );
  }
}

function companyCodePrefix(companyId: string) {
  if (companyId === DEFAULT_COMPANY_ID) return "ODT";
  const short = findCompany(companyId)?.shortName ?? "";
  return short.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "EMP";
}

/**
 * Repair logins created before every login got its own employee record: those were linked
 * to the employee record of whoever created them, so they never appeared in the employee
 * list. Give each such login its own record.
 */
export function repairManagedAccountLinks() {
  let repaired = 0;
  for (let index = 0; index < extraAccounts.length; index += 1) {
    const account = extraAccounts[index];
    const linked = findEmployee(account.employeeId);
    const sharesRecord =
      !linked ||
      (linked.email.toLowerCase() !== account.email.toLowerCase() &&
        allAccounts().some(
          (other) =>
            other.id !== account.id &&
            other.email.toLowerCase() === linked.email.toLowerCase() &&
            other.employeeId === account.employeeId,
        ));
    if (!sharesRecord) continue;
    const companyId = account.companyId || DEFAULT_COMPANY_ID;
    const employee = createEmployeeRecord({
      companyId,
      name: account.name,
      email: account.email,
      phone: account.phone,
      codePrefix: companyCodePrefix(companyId),
    });
    extraAccounts[index] = { ...account, employeeId: employee.id };
    repaired += 1;
  }
  return repaired;
}

export function createManagedUser(
  actor: AuthUser,
  input: {
    name: string;
    email: string;
    phone?: string;
    role?: UserRole;
    roles?: UserRole[];
    employeeId?: string | null;
  },
): ManagedUser {
  assertCanEditUsers(actor);

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phoneRaw = input.phone?.trim() ?? "";
  const { role, roles } = normalizeUserRoles({
    role: input.role,
    roles: input.roles?.length ? input.roles : input.role ? [input.role] : ["employee"],
  });

  if (!name || !email) throw new Error("Name and email are required.");
  if (!phoneRaw || !isValidMobile(phoneRaw)) {
    throw new Error("A valid 10-digit Indian mobile number is required.");
  }
  const phone = formatPhone(phoneRaw);
  for (const item of roles) {
    if (!isValidRoleId(item)) throw new Error(`Invalid role: ${item}`);
  }
  assertAssignableRoles(actor, roles);
  assertNoRoleConflicts(roles);
  if (findManagedAccount(email)) {
    throw new Error("That email is already assigned to a user.");
  }
  if (findManagedAccountByPhone(phone)) {
    throw new Error("That mobile number is already registered.");
  }

  const companyId = actorCompanyId(actor);
  let employeeId = input.employeeId?.trim() || "";
  if (employeeId) {
    const linked = findEmployee(employeeId);
    if (!linked) throw new Error("Employee link was not found.");
    const linkedCompany = linked.companyId || DEFAULT_COMPANY_ID;
    assertSameCompany(actor, linkedCompany);
  }
  if (!employeeId) {
    const byEmail = employees.find(
      (person) =>
        person.email.toLowerCase() === email &&
        (isSuperAdmin(roleIdsOf(actor)) ||
          (person.companyId ?? DEFAULT_COMPANY_ID) === companyId),
    );
    employeeId = byEmail?.id ?? "";
  }
  if (employeeId) {
    const owner = allAccounts().find((account) => account.employeeId === employeeId);
    if (owner) {
      throw new Error(`That employee already has a login (${owner.email}).`);
    }
  } else {
    // A new login always gets its own employee record so the person shows up in the
    // company's employee list (never share someone else's record).
    const employee = createEmployeeRecord({
      companyId,
      name,
      email,
      phone,
      codePrefix: companyCodePrefix(companyId),
    });
    employeeId = employee.id;
    openJoinerOnboarding(employee);
    rebuildPayslips();
  }

  const account: AuthUser = {
    id: `user-${Date.now().toString(36)}`,
    email,
    name,
    phone,
    role,
    roles,
    employeeId,
    companyId,
  };
  extraAccounts = [...extraAccounts, account];
  return listManagedUsers().find((row) => row.id === account.id)!;
}

/** Login for a person hired from an accepted offer. Demo password is the usual one. */
export function ensureEmployeeLogin(employee: { id: string; email: string; displayName: string; phone: string; companyId: string }) {
  const existing = allAccounts().find((account) => account.employeeId === employee.id || account.email === employee.email);
  if (existing) return existing;
  const account: AuthUser = {
    id: `user-${Date.now().toString(36)}`,
    email: employee.email.toLowerCase(),
    name: employee.displayName,
    phone: employee.phone,
    role: "employee",
    roles: ["employee"],
    employeeId: employee.id,
    companyId: employee.companyId,
  };
  extraAccounts = [...extraAccounts, account];
  return account;
}

export function assignManagedRoles(
  actor: AuthUser,
  input: { userId: string; roles: UserRole[] },
): ManagedUser {
  assertCanEditUsers(actor);
  if (!input.roles.length) throw new Error("Assign at least one role.");
  for (const role of input.roles) {
    if (!isValidRoleId(role)) throw new Error(`Invalid role: ${role}`);
  }
  assertAssignableRoles(actor, input.roles);
  assertNoRoleConflicts(input.roles);

  const existing =
    demoAccounts.find((account) => account.id === input.userId) ??
    extraAccounts.find((account) => account.id === input.userId);
  if (!existing) throw new Error("User was not found.");
  assertSameCompany(actor, existing.companyId || DEFAULT_COMPANY_ID);
  assertCanManageTarget(actor, existing);

  const nextRoles = [...new Set(input.roles)];
  const nextRole = primaryRole(nextRoles as RoleId[]) as UserRole;

  const bump = (account: AuthUser): AuthUser =>
    account.id === input.userId
      ? { ...account, roles: nextRoles, role: nextRole }
      : account;

  const inSeed = demoAccounts.findIndex((account) => account.id === input.userId);
  if (inSeed >= 0) {
    demoAccounts[inSeed] = bump(demoAccounts[inSeed]);
  } else {
    const idx = extraAccounts.findIndex((account) => account.id === input.userId);
    if (idx < 0) throw new Error("User was not found.");
    extraAccounts[idx] = bump(extraAccounts[idx]);
  }

  const updated = listManagedUsers().find((row) => row.id === input.userId);
  if (!updated) throw new Error("User was not found.");
  return updated;
}

/** @deprecated prefer assignManagedRoles */
export function assignManagedRole(
  actor: AuthUser,
  input: { userId: string; role: UserRole },
): ManagedUser {
  return assignManagedRoles(actor, { userId: input.userId, roles: [input.role] });
}

export function userCanBeEditedBy(actor: AuthUser, target: AuthUser): boolean {
  if (isSuperAdmin(roleIdsOf(actor))) return true;
  return actorPrivilegeRank(target) < actorPrivilegeRank(actor);
}

/** Keep managed (extra) login accounts aligned after profile edits. */
export function syncExtraLoginIdentity(employeeId: string) {
  const employee = findEmployee(employeeId);
  if (!employee) return;
  const name = `${employee.firstName} ${employee.lastName}`.trim();
  extraAccounts = extraAccounts.map((account) =>
    account.employeeId === employeeId
      ? { ...account, name, phone: employee.phone }
      : account,
  );
}

/** AuthUser linked to an employee id (seed or managed). */
export function findAccountByEmployeeId(employeeId: string): AuthUser | null {
  return (
    allAccounts().find((account) => account.employeeId === employeeId) ?? null
  );
}

export function userDirectoryMeta(actor?: AuthUser) {
  const grantable = actor ? rolesGrantableBy(actor) : listAssignableRoles();
  const platform = actor ? isSuperAdmin(roleIdsOf(actor)) : true;
  const scopedCompanyId = actor && !platform ? actorCompanyId(actor) : null;

  const scopedEmployees = employees.filter((person) =>
    scopedCompanyId
      ? (person.companyId ?? DEFAULT_COMPANY_ID) === scopedCompanyId
      : true,
  );

  const companies = (
    scopedCompanyId
      ? listCompanies().filter((company) => company.id === scopedCompanyId)
      : listCompanies()
  ).map((company) => ({
    id: company.id,
    slug: company.slug,
    shortName: company.shortName,
    legalName: company.legalName,
  }));

  return {
    roles: grantable.map((role) => ({
      value: role.id,
      label: role.label,
      blurb: role.blurb,
      category: role.category,
    })),
    systemRoles: grantable.filter((role) => role.category === "system"),
    customRoles: grantable.filter((role) => role.category === "custom"),
    employees: scopedEmployees.map((person) => ({
      id: person.id,
      name: `${person.firstName} ${person.lastName}`,
      email: person.email,
      code: person.employeeCode,
      department: person.department,
      companyId: person.companyId ?? DEFAULT_COMPANY_ID,
    })),
    companies,
    roleConflicts: ROLE_CONFLICTS.map((pair) => ({ a: pair.a, b: pair.b, reason: pair.reason })),
    companyId: scopedCompanyId,
    canFilterCompanies: platform,
    privilegeNote: actor
      ? isSuperAdmin(roleIdsOf(actor))
        ? "You can assign any role, including Super Admin and Company Admin."
        : `You can assign roles below ${roleLabel(primaryRole(roleIdsOf(actor)))}. Super Admin and Company Admin cannot be granted from this login. You only see users in your company.`
      : null,
  };
}
