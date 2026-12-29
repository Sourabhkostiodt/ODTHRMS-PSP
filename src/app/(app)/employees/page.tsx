"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Users } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { cn, fullName } from "@/lib/utils";
import type { EmployeeRecord } from "@/lib/types";

type DirectoryRow = EmployeeRecord & { managerName: string | null };

function statusBadge(status: EmployeeRecord["status"]) {
  if (status === "on_leave") {
    return {
      label: "Leave",
      className:
        "bg-amber-100 text-amber-900 ring-1 ring-amber-300 dark:bg-amber-500/20 dark:text-amber-100 dark:ring-amber-400/40",
    };
  }
  if (status === "exited") {
    return {
      label: "Exited",
      className:
        "bg-rose-100 text-rose-900 ring-1 ring-rose-300 dark:bg-rose-500/20 dark:text-rose-100 dark:ring-rose-400/40",
    };
  }
  if (status === "probation") {
    return {
      label: "Probation",
      className:
        "bg-slate-100 text-slate-800 ring-1 ring-slate-300 dark:bg-slate-500/20 dark:text-slate-200 dark:ring-slate-400/40",
    };
  }
  return {
    label: "Active",
    className:
      "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-100 dark:ring-emerald-400/40",
  };
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<DirectoryRow[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (department) params.set("department", department);
      const response = await apiFetch<{
        data: DirectoryRow[];
        meta: { departments: string[] };
      }>(`/api/employees?${params.toString()}`);
      setEmployees(response.data);
      setDepartments(response.meta.departments);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "Failed to load employees.",
      );
    } finally {
      setLoading(false);
    }
  }, [query, department]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 200);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Directory"
        title="Peoples"
        description="Search people in your company by name, role, department, location, or email."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Peoples" },
        ]}
      />

      <FeatureHero
        variant="people"
        badge="Directory"
        badgeIcon={Users}
        kicker="Roster"
        title="Find people across the company"
        description="Search the company directory by name, role, department, location, or email."
        stats={[
          { label: "People", value: loading ? "…" : employees.length },
          { label: "Depts", value: loading ? "…" : departments.length },
          {
            label: "On leave",
            value: employees.filter((person) => person.status === "on_leave").length,
          },
        ]}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search employees or actions"
          className="sm:max-w-md"
        />
        <select
          value={department}
          onChange={(event) => setDepartment(event.target.value)}
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="">All departments</option>
          {departments.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <p className="self-center text-sm font-light text-slate-500 dark:text-slate-400">
          {loading ? "Searching…" : `${employees.length} peers`}
        </p>
      </div>

      {loading && employees.length === 0 ? <LoadingState label="Loading peers…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && employees.length === 0 ? (
        <EmptyState
          title="No people match this filter"
          description="Try another name, clear the department filter, or reset search."
        />
      ) : null}

      {!error && employees.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {employees.map((employee) => {
            const badge = statusBadge(employee.status);
            return (
              <Link
                key={employee.id}
                href={`/employees/${employee.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft transition hover:border-orange-500/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-orange-400/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="h-11 w-11">
                      <AvatarFallback>{employee.avatarInitials}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {fullName(employee)}
                      </p>
                      <p className="truncate text-xs font-light text-slate-500 dark:text-slate-400">
                        {employee.designation}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]",
                      badge.className,
                    )}
                  >
                    {badge.label}
                  </span>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span>
                      {employee.location} · {employee.department}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span className="truncate">{employee.email}</span>
                  </div>
                  <div className="pt-1 text-[11px] font-light text-slate-500 dark:text-slate-400">
                    {employee.employeeCode}
                    {employee.managerName ? ` · Reports to ${employee.managerName}` : ""}
                  </div>
                </dl>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
