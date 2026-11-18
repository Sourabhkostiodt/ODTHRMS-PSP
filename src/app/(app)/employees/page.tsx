"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type { Employee } from "@/lib/types";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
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
        data: Employee[];
        meta: { departments: string[] };
      }>(`/api/employees?${params.toString()}`);
      setEmployees(response.data);
      setDepartments(response.meta.departments);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load employees.",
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

  const statusVariant = useMemo(
    () =>
      ({
        active: "success",
        on_leave: "warning",
        probation: "secondary",
      }) as const,
    [],
  );

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Employee directory"
        description="Search people across departments, locations, and roles."
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, code, role…"
          className="sm:max-w-sm"
        />
        <select
          value={department}
          onChange={(event) => setDepartment(event.target.value)}
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800"
        >
          <option value="">All departments</option>
          {departments.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {loading ? <LoadingState label="Loading directory…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && employees.length === 0 ? (
        <EmptyState
          title="No people match this filter"
          description="Try another name, clear the department filter, or reset search."
        />
      ) : null}

      {!loading && !error && employees.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 shadow-soft">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => (
                  <tr
                    key={employee.id}
                    className="border-t border-slate-100 hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback>
                            {employee.avatarInitials}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-slate-900">
                            {employee.firstName} {employee.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {employee.employeeCode} · {employee.designation}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {employee.department}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {employee.location}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatDate(employee.joinDate)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant[employee.status]}>
                        {employee.status.replace("_", " ")}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}