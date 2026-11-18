"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type { AuthUser, Employee } from "@/lib/types";

export default function ProfilePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{
        user: AuthUser;
        employee: Employee | null;
      }>("/api/auth/me");
      setUser(response.user);
      setEmployee(response.employee);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load profile.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="My profile"
        description="Basic identity and employment details for the signed-in demo user."
      />

      {loading ? <LoadingState label="Loading profile…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && !user ? (
        <EmptyState
          title="Profile unavailable"
          description="Sign in again to restore your session."
        />
      ) : null}

      {!loading && !error && user ? (
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-soft">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="text-sm">
                  {employee?.avatarInitials ??
                    user.name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {user.name}
                </h3>
                <p className="text-sm text-slate-600">{user.email}</p>
                <Badge className="mt-2 capitalize" variant="default">
                  {user.role}
                </Badge>
              </div>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-slate-600">
              This profile is backed by the demo session cookie. Use it to walk
              stakeholders through a typical employee record without connecting
              a real identity provider.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-soft">
            <h3 className="text-base font-semibold text-slate-900">
              Employment details
            </h3>
            {employee ? (
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Employee code" value={employee.employeeCode} />
                <Field label="Department" value={employee.department} />
                <Field label="Designation" value={employee.designation} />
                <Field label="Location" value={employee.location} />
                <Field label="Phone" value={employee.phone} />
                <Field label="Join date" value={formatDate(employee.joinDate)} />
                <Field
                  label="Status"
                  value={employee.status.replace("_", " ")}
                />
                <Field label="Work email" value={employee.email} />
              </dl>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                No linked employee record for this session.
              </p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-slate-900">{value}</dd>
    </div>
  );
}