"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Shield, UserPlus, X } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { roleLabel } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";

type ManagedUser = {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
  roles: UserRole[];
  roleLabels: string[];
  employeeId: string;
  companyId: string;
  companyName: string;
  companyShortName: string;
  employeeCode: string | null;
  department: string | null;
  designation: string | null;
  canEditRoles?: boolean;
};

type RoleOption = {
  value: string;
  label: string;
  blurb: string;
  category: "system" | "custom";
};

type CompanyOption = {
  id: string;
  slug: string;
  shortName: string;
  legalName: string;
};

type Meta = {
  roles: RoleOption[];
  systemRoles: RoleOption[];
  customRoles: RoleOption[];
  employees: {
    id: string;
    name: string;
    email: string;
    code: string;
    department: string;
    companyId?: string;
  }[];
  companies: CompanyOption[];
  roleConflicts?: { a: string; b: string; reason: string }[];
  companyId?: string | null;
  canFilterCompanies?: boolean;
  canEdit?: boolean;
  privilegeNote?: string | null;
};

type PanelMode = null | "create" | { edit: string };

const PAGE_SIZE = 8;

export default function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [panel, setPanel] = useState<PanelMode>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(["employee"]);
  const [employeeId, setEmployeeId] = useState("");
  const [draftRoles, setDraftRoles] = useState<string[]>(["employee"]);
  const [roleFilter, setRoleFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{ data: ManagedUser[]; meta: Meta }>("/api/users");
      setUsers(response.data);
      setMeta(response.meta);
      if (response.meta.canFilterCompanies === false && response.meta.companyId) {
        setCompanyFilter(response.meta.companyId);
      }
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load users. Your role cannot open Administration.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return users.filter((user) => {
      if (companyFilter !== "all" && user.companyId !== companyFilter) return false;
      if (!needle) return true;
      const hay = [
        user.name,
        user.email,
        user.phone,
        user.employeeCode ?? "",
        user.department ?? "",
        user.designation ?? "",
        user.companyName ?? "",
        user.companyShortName ?? "",
        ...user.roleLabels,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [users, query, companyFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [query, companyFilter]);

  const editingUser =
    panel && typeof panel === "object"
      ? users.find((user) => user.id === panel.edit) ?? null
      : null;

  const roleOptions = useMemo(() => {
    const needle = roleFilter.trim().toLowerCase();
    const list = meta?.roles ?? [];
    if (!needle) return list;
    return list.filter(
      (role) =>
        role.label.toLowerCase().includes(needle) ||
        role.blurb.toLowerCase().includes(needle) ||
        role.value.includes(needle),
    );
  }, [meta?.roles, roleFilter]);

  function openCreate() {
    setMessage(null);
    setError(null);
    setName("");
    setEmail("");
    setPhone("");
    setSelectedRoles(["employee"]);
    setEmployeeId("");
    setRoleFilter("");
    setPanel("create");
  }

  function openEdit(user: ManagedUser) {
    setMessage(null);
    setError(null);
    setDraftRoles([...user.roles]);
    setRoleFilter("");
    setPanel({ edit: user.id });
  }

  function closePanel() {
    setPanel(null);
    setRoleFilter("");
  }

  function toggleRole(list: string[], role: string, setter: (next: string[]) => void) {
    const next = list.includes(role)
      ? list.filter((item) => item !== role)
      : [...list, role];
    setter(next.length ? next : ["employee"]);
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await apiFetch<{ user: ManagedUser; message: string }>("/api/users", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          phone,
          roles: selectedRoles,
          employeeId: employeeId || null,
        }),
      });
      setMessage(response.message);
      closePanel();
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not create user.");
    } finally {
      setSaving(false);
    }
  }

  async function onSaveRoles(event: FormEvent) {
    event.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await apiFetch<{ user: ManagedUser; message: string }>("/api/users", {
        method: "POST",
        body: JSON.stringify({
          action: "assign_roles",
          userId: editingUser.id,
          roles: draftRoles,
        }),
      });
      setMessage(response.message);
      closePanel();
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not assign roles.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Users & roles"
        description="Directory of logins. Create accounts and assign roles without scrolling a wall of checkboxes."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Administration" },
          { label: "Users & roles" },
        ]}
      />

      <FeatureHero
        variant="users"
        badge="Access"
        badgeIcon={Shield}
        kicker="Directory"
        title="Logins and role assignments"
        description="Create accounts and assign roles without scrolling a wall of checkboxes."
        stats={[
          { label: "Users", value: users.length },
          { label: "Roles", value: meta?.roles.length ?? 0 },
          { label: "Companies", value: meta?.companies.length ?? 1 },
        ]}
      />

      {message ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {message}
        </p>
      ) : null}
      {meta?.privilegeNote ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-950 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {meta.privilegeNote}
        </p>
      ) : null}
      {meta && meta.canEdit === false ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          View-only Administration. You can review users and roles, but you cannot create accounts or
          change assignments.
        </p>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2">
            <Shield className="h-4 w-4 shrink-0 text-orange-700 dark:text-orange-300" />
            <div>
              <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                User directory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {filtered.length} account{filtered.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {meta?.canFilterCompanies ? (
              <select
                value={companyFilter}
                onChange={(event) => setCompanyFilter(event.target.value)}
                aria-label="Filter by company"
                className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="all">All companies</option>
                {(meta?.companies ?? []).map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.shortName}
                  </option>
                ))}
              </select>
            ) : meta?.companies?.[0] ? (
              <span className="inline-flex h-9 items-center rounded-md border border-orange-700/25 bg-orange-50 px-2.5 text-xs font-medium text-orange-900 dark:border-orange-400/25 dark:bg-orange-950/40 dark:text-orange-100">
                {meta.companies[0].shortName}
              </span>
            ) : null}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, email, role…"
                className="h-9 w-52 pl-8 text-sm md:w-60"
              />
            </div>
            <Button
              type="button"
              size="sm"
              disabled={meta?.canEdit === false}
              onClick={openCreate}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add user
            </Button>
          </div>
        </div>

        {loading && users.length === 0 ? (
          <div className="p-6">
            <LoadingState label="Loading users…" />
          </div>
        ) : null}
        {!loading && error && users.length === 0 ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={load} />
          </div>
        ) : null}
        {!loading && !error && filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={query ? "No matches" : "No users yet"}
              description={
                query
                  ? "Try a different search."
                  : "Create the first sign-in account with Add user."
              }
            />
          </div>
        ) : null}

        {pageRows.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 dark:border-slate-800">
                    <th className="px-4 py-2.5 font-medium">User</th>
                    <th className="px-4 py-2.5 font-medium">Company</th>
                    <th className="px-4 py-2.5 font-medium">Employee</th>
                    <th className="px-4 py-2.5 font-medium">Primary</th>
                    <th className="px-4 py-2.5 font-medium">Roles</th>
                    <th className="px-4 py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((user) => {
                    const editable = Boolean(meta?.canEdit && user.canEditRoles !== false);
                    return (
                      <tr
                        key={user.id}
                        className="border-b border-slate-50 last:border-0 dark:border-slate-800/80"
                      >
                        <td className="px-4 py-3 align-top">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {user.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                          {user.phone ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">{user.phone}</p>
                          ) : null}
                          {!editable ? (
                            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                              Locked — at or above your level
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <p className="text-sm text-slate-800 dark:text-slate-100">
                            {user.companyShortName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{user.companyName}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-xs text-slate-600 dark:text-slate-300">
                          {user.employeeCode ? (
                            <>
                              <p>{user.employeeCode}</p>
                              <p className="text-slate-500 dark:text-slate-400">
                                {user.designation ?? "—"}
                                {user.department ? ` · ${user.department}` : ""}
                              </p>
                            </>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">Not linked</span>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <Badge variant={user.role === "super_admin" ? "warning" : "secondary"}>
                            {roleLabel(user.role)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex max-w-[18rem] flex-wrap gap-1">
                            {[user.role, ...user.roles.filter((role) => role !== user.role)].map((role) => (
                              <span
                                key={role}
                                className={cn(
                                  "rounded-md px-1.5 py-0.5 text-[11px]",
                                  role === user.role
                                    ? "bg-slate-100 font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                                    : "border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300",
                                )}
                              >
                                {roleLabel(role)}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!editable}
                            onClick={() => openEdit(user)}
                          >
                            <Pencil className="mr-1.5 h-3.5 w-3.5" />
                            Roles
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pageCount > 1 ? (
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 dark:border-slate-800">
                <span>
                  Page {safePage + 1} of {pageCount}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={safePage >= pageCount - 1}
                    onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {error && users.length > 0 ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      {panel ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Close panel"
            onClick={closePanel}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  {panel === "create" ? "Create" : "Edit roles"}
                </p>
                <h3 className="mt-1 text-lg font-medium text-slate-900 dark:text-slate-100">
                  {panel === "create" ? "Add user" : editingUser?.name ?? "User"}
                </h3>
                {panel !== "create" && editingUser ? (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{editingUser.email}</p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Create a sign-in. Every assigned role is included when they log in.
                  </p>
                )}
              </div>
              <Button type="button" size="icon" variant="outline" onClick={closePanel}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {panel === "create" ? (
                <form id="create-user-form" className="space-y-3" onSubmit={onCreate}>
                  <Field label="Full name">
                    <Input value={name} onChange={(e) => setName(e.target.value)} required />
                  </Field>
                  <Field label="Work email">
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </Field>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This email is their login. In local development the password is “password”. If you assign two roles, they see the pages of both.
                  </p>
                  <Field label="Mobile number">
                    <Input
                      type="tel"
                      inputMode="numeric"
                      placeholder="10-digit Indian mobile"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      pattern="[6-9][0-9]{9}|(\+91[-\s]?)?[6-9][0-9]{9}"
                      title="Enter a valid 10-digit Indian mobile number"
                    />
                  </Field>
                  <Field label="Employee record">
                    <select
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">Create a new employee (appears in the employee list)</option>
                      {(meta?.employees ?? [])
                        .filter(
                          (person) =>
                            companyFilter === "all" ||
                            !person.companyId ||
                            person.companyId === companyFilter,
                        )
                        .map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.name} · {person.code}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <RolePicker
                    options={roleOptions}
                    selected={selectedRoles}
                    filter={roleFilter}
                    onFilter={setRoleFilter}
                    conflicts={meta?.roleConflicts}
                    onToggle={(role) =>
                      toggleRole(selectedRoles, role, setSelectedRoles)
                    }
                  />
                </form>
              ) : editingUser ? (
                <form id="edit-roles-form" className="space-y-3" onSubmit={onSaveRoles}>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    Primary badge follows highest rank after save. Current:{" "}
                    <span className="font-medium">{roleLabel(editingUser.role)}</span>
                  </div>
                  <RolePicker
                    options={roleOptions}
                    selected={draftRoles}
                    filter={roleFilter}
                    onFilter={setRoleFilter}
                    conflicts={meta?.roleConflicts}
                    onToggle={(role) => toggleRole(draftRoles, role, setDraftRoles)}
                  />
                </form>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">User not found.</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">
              <Button type="button" variant="outline" onClick={closePanel}>
                Cancel
              </Button>
              {panel === "create" ? (
                <Button
                  type="submit"
                  form="create-user-form"
                  disabled={saving || selectedRoles.length === 0 || meta?.canEdit === false}
                >
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                  {saving ? "Saving…" : "Create user"}
                </Button>
              ) : (
                <Button
                  type="submit"
                  form="edit-roles-form"
                  disabled={saving || draftRoles.length === 0 || !editingUser}
                >
                  {saving ? "Saving…" : "Save roles"}
                </Button>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function RolePicker({
  options,
  selected,
  filter,
  onFilter,
  onToggle,
  conflicts = [],
}: {
  options: RoleOption[];
  selected: string[];
  filter: string;
  onFilter: (value: string) => void;
  onToggle: (role: string) => void;
  conflicts?: { a: string; b: string; reason: string }[];
}) {
  /** Selected roles that would break separation of duties if this one were added. */
  function conflictWith(role: string) {
    return conflicts
      .filter((pair) => (pair.a === role && selected.includes(pair.b)) || (pair.b === role && selected.includes(pair.a)))
      .map((pair) => ({ other: pair.a === role ? pair.b : pair.a, reason: pair.reason }));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label>Roles ({selected.length} selected)</Label>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">Search to filter</span>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        One person can hold several roles, for example Payroll Admin plus Employee. Roles that would let one person
        both prepare and approve payroll cannot be combined.
      </p>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <Input
          value={filter}
          onChange={(event) => onFilter(event.target.value)}
          placeholder="Filter roles…"
          className="h-9 pl-8 text-sm"
        />
      </div>
      {selected.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {selected.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => onToggle(role)}
              className="rounded-md border border-orange-600/40 bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-900 dark:border-orange-400/40 dark:bg-orange-950/40 dark:text-orange-100"
            >
              {roleLabel(role)} ×
            </button>
          ))}
        </div>
      ) : null}
      <div className="max-h-64 space-y-0.5 overflow-y-auto rounded-xl border border-slate-200 p-1.5 dark:border-slate-700">
        {options.length === 0 ? (
          <p className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">No roles match that filter.</p>
        ) : (
          options.map((role) => {
            const active = selected.includes(role.value);
            const blocked = active ? [] : conflictWith(role.value);
            return (
              <button
                key={role.value}
                type="button"
                disabled={blocked.length > 0}
                title={blocked.length ? `Cannot be combined with ${roleLabel(blocked[0].other)}: ${blocked[0].reason}` : undefined}
                onClick={() => onToggle(role.value)}
                className={cn(
                  "flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition",
                  blocked.length ? "cursor-not-allowed opacity-50" : null,
                  active
                    ? "bg-orange-50 dark:bg-orange-950/40"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px]",
                    active
                      ? "border-orange-600 bg-orange-600 text-white"
                      : "border-slate-300 dark:border-slate-600",
                  )}
                >
                  {active ? "✓" : ""}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm text-slate-800 dark:text-slate-100">
                    {role.label}
                    <span className="ml-2 text-[10px] uppercase text-slate-400 dark:text-slate-500">
                      {role.category}
                    </span>
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{role.blurb}</span>
                  {blocked.length ? (
                    <span className="block text-[11px] text-amber-700 dark:text-amber-300">
                      Not allowed with {roleLabel(blocked[0].other)} ({blocked[0].reason})
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
