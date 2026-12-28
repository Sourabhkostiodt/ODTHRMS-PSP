"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  can,
  canApplyLeave,
  canManageUsers,
  canSeeMyTeam,
  canSeeOrgChart,
  canSeePeoplesDirectory,
  isSuperAdmin,
  roleIdsOf,
} from "@/lib/permissions/engine";
import type { ModuleId } from "@/lib/permissions/catalog";
import { fullName } from "@/lib/utils";
import type { EmployeeRecord, UserRole } from "@/lib/types";

const PAGE_SIZE = 5;

const actions: {
  label: string;
  hint: string;
  href: string;
  module: ModuleId;
  action?: "view" | "approve" | "create";
  gate?: "peoples" | "org" | "team" | "users" | "companies" | "apply-leave";
}[] = [
  { label: "Apply leave", hint: "Leave", href: "/leave?tab=apply", module: "workspace", gate: "apply-leave" },
  { label: "Approve leave", hint: "Leave", href: "/leave?tab=approve", module: "leave", action: "approve" },
  { label: "Web clock-in", hint: "Attendance", href: "/attendance", module: "attendance", action: "create" },
  { label: "My finances", hint: "Workspace", href: "/finance", module: "workspace" },
  { label: "Documents", hint: "Workspace", href: "/documents", module: "workspace" },
  { label: "My team", hint: "People", href: "/team", module: "people", gate: "team" },
  { label: "Payslips", hint: "Payroll", href: "/payroll", module: "payroll" },
  { label: "Org chart", hint: "People", href: "/org", module: "people", gate: "org" },
  { label: "KRAs", hint: "Performance", href: "/performance/kras", module: "performance" },
  { label: "Holiday calendar", hint: "Leave", href: "/holidays", module: "leave" },
  { label: "Peoples directory", hint: "People", href: "/employees", module: "people", gate: "peoples" },
  { label: "Users & roles", hint: "Administration", href: "/users", module: "administration", gate: "users" },
  { label: "Companies", hint: "Platform", href: "/companies", module: "administration", gate: "companies" },
];

export function CommandSearch({
  role = "employee",
  roles,
}: {
  role?: string;
  roles?: UserRole[];
}) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<EmployeeRecord[]>([]);
  const [peoplePage, setPeoplePage] = useState(0);
  const [actionPage, setActionPage] = useState(0);

  const roleIds = roleIdsOf({ role, roles });
  const maySearchPeople = canSeePeoplesDirectory(roleIds) || canSeeMyTeam(roleIds);

  useEffect(() => {
    if (!open || !maySearchPeople || people.length > 0) return;
    let cancelled = false;
    apiFetch<{ data: EmployeeRecord[] }>("/api/employees")
      .then((response) => {
        if (!cancelled) setPeople(response.data);
      })
      .catch(() => {
        if (!cancelled) setPeople([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, people.length, maySearchPeople]);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  useEffect(() => {
    setPeoplePage(0);
    setActionPage(0);
  }, [query]);

  const needle = query.trim().toLowerCase();
  const matches = useMemo(() => {
    const peopleHits = maySearchPeople
      ? people.filter((person) => {
          const haystack =
            `${fullName(person)} ${person.department} ${person.designation} ${person.employeeCode}`.toLowerCase();
          return needle ? haystack.includes(needle) : false;
        })
      : [];

    const actionHits = actions
      .filter((action) => {
        if (action.gate === "apply-leave") return canApplyLeave(roleIds);
        if (!can(roleIds, action.module, action.action ?? "view")) return false;
        if (action.gate === "peoples") return canSeePeoplesDirectory(roleIds);
        if (action.gate === "org") return canSeeOrgChart(roleIds);
        if (action.gate === "team") return canSeeMyTeam(roleIds);
        if (action.gate === "users") return canManageUsers(roleIds);
        if (action.gate === "companies") return isSuperAdmin(roleIds);
        return true;
      })
      .filter((action) =>
        needle ? `${action.label} ${action.hint}`.toLowerCase().includes(needle) : true,
      );

    return { peopleHits, actionHits };
  }, [needle, people, roleIds, maySearchPeople]);

  const peoplePages = Math.max(1, Math.ceil(matches.peopleHits.length / PAGE_SIZE));
  const actionPages = Math.max(1, Math.ceil(matches.actionHits.length / PAGE_SIZE));
  const safePeoplePage = Math.min(peoplePage, peoplePages - 1);
  const safeActionPage = Math.min(actionPage, actionPages - 1);

  const pagedPeople = matches.peopleHits.slice(
    safePeoplePage * PAGE_SIZE,
    safePeoplePage * PAGE_SIZE + PAGE_SIZE,
  );
  const pagedActions = matches.actionHits.slice(
    safeActionPage * PAGE_SIZE,
    safeActionPage * PAGE_SIZE + PAGE_SIZE,
  );

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <div ref={box} className="relative w-full max-w-sm lg:max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
      <input
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search people or actions"
        className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-orange-700/40 focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
      />
      {open ? (
        <div className="absolute left-0 right-0 top-11 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-slate-700 dark:bg-slate-900">
          <div className="max-h-[22rem] overflow-y-auto p-2">
            {matches.actionHits.length ? (
              <div className="mb-2">
                <div className="flex items-center justify-between px-2 py-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                    Actions
                  </p>
                  {matches.actionHits.length > PAGE_SIZE ? (
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">
                      {matches.actionHits.length} results
                    </span>
                  ) : null}
                </div>
                {pagedActions.map((action) => (
                  <button
                    key={action.href + action.label}
                    type="button"
                    onClick={() => go(action.href)}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-orange-50 dark:hover:bg-orange-950/40"
                  >
                    <span className="text-slate-800 dark:text-slate-100">{action.label}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">{action.hint}</span>
                  </button>
                ))}
                {matches.actionHits.length > PAGE_SIZE ? (
                  <Pager
                    page={safeActionPage}
                    pages={actionPages}
                    onPrev={() => setActionPage((p) => Math.max(0, p - 1))}
                    onNext={() => setActionPage((p) => Math.min(actionPages - 1, p + 1))}
                  />
                ) : null}
              </div>
            ) : null}
            {matches.peopleHits.length ? (
              <div>
                <div className="flex items-center justify-between px-2 py-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                    People
                  </p>
                  {matches.peopleHits.length > PAGE_SIZE ? (
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">
                      {matches.peopleHits.length} results
                    </span>
                  ) : null}
                </div>
                {pagedPeople.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => go(`/employees/${person.id}`)}
                    className="flex w-full flex-col rounded-lg px-2 py-2 text-left hover:bg-orange-50 dark:hover:bg-orange-950/40"
                  >
                    <span className="text-sm text-slate-800 dark:text-slate-100">
                      {fullName(person)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {person.designation} · {person.department}
                    </span>
                  </button>
                ))}
                {matches.peopleHits.length > PAGE_SIZE ? (
                  <Pager
                    page={safePeoplePage}
                    pages={peoplePages}
                    onPrev={() => setPeoplePage((p) => Math.max(0, p - 1))}
                    onNext={() => setPeoplePage((p) => Math.min(peoplePages - 1, p + 1))}
                  />
                ) : null}
              </div>
            ) : null}
            {!matches.actionHits.length && !matches.peopleHits.length ? (
              <p className="px-2 py-3 text-sm text-slate-500 dark:text-slate-400">No matches</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Pager({
  page,
  pages,
  onPrev,
  onNext,
}: {
  page: number;
  pages: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="mt-1 flex items-center justify-between gap-2 border-t border-slate-100 px-1 pt-2 dark:border-slate-800">
      <button
        type="button"
        onClick={onPrev}
        disabled={page <= 0}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        Prev
      </button>
      <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
        {page + 1} / {pages}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={page >= pages - 1}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        Next
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
