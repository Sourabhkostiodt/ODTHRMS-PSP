"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatCurrency } from "@/lib/utils";
import type {
  AttendanceSummary,
  AuthUser,
  Employee,
  LeaveRequest,
  Payslip,
} from "@/lib/types";

type OverviewResponse = {
  employees: Employee[];
  leave: { requests: LeaveRequest[]; meta: { pendingCount: number } };
  attendance: AttendanceSummary;
  payroll: { latest: Payslip | null };
  me: AuthUser;
};

export default function DashboardPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, employees, leave, attendance, payroll] = await Promise.all([
        apiFetch<{ user: AuthUser }>("/api/auth/me"),
        apiFetch<{ data: Employee[] }>("/api/employees"),
        apiFetch<{
          requests: LeaveRequest[];
          meta: { pendingCount: number };
        }>("/api/leave?scope=team"),
        apiFetch<{ data: AttendanceSummary }>("/api/attendance"),
        apiFetch<{ latest: Payslip | null }>("/api/payroll?scope=mine"),
      ]);

      setData({
        me: me.user,
        employees: employees.data,
        leave,
        attendance: attendance.data,
        payroll,
      });
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load overview.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <>
        <PageHeader
          title="Overview"
          description="A quick pulse on people, leave, attendance, and payroll."
        />
        <LoadingState label="Loading overview…" />
      </>
    );
  }

  if (error) {
    return (
      <>
        <PageHeader
          title="Overview"
          description="A quick pulse on people, leave, attendance, and payroll."
        />
        <ErrorState message={error} onRetry={load} />
      </>
    );
  }

  if (!data) {
    return (
      <EmptyState
        title="Nothing to show yet"
        description="Sign in again or refresh to load sample HR data."
      />
    );
  }

  const activeCount = data.employees.filter((e) => e.status === "active").length;
  const pendingLeave = data.leave.meta.pendingCount;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`Good day, ${data.me.name.split(" ")[0]}`}
        description="Northstar keeps roster, time off, attendance, and payslips in one place for walkthroughs."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="People in directory"
          value={String(data.employees.length)}
          hint={`${activeCount} currently active`}
          href="/employees"
        />
        <Metric
          label="Pending leave"
          value={String(pendingLeave)}
          hint="Awaiting manager action"
          href="/leave"
        />
        <Metric
          label="Present this month"
          value={String(data.attendance.presentDays)}
          hint={`${data.attendance.averageHours.toFixed(1)} hrs avg / day`}
          href="/attendance"
        />
        <Metric
          label="Latest net pay"
          value={
            data.payroll.latest
              ? formatCurrency(data.payroll.latest.netPay)
              : "—"
          }
          hint={data.payroll.latest?.payPeriod ?? "No payslip yet"}
          href="/payroll"
        />
      </div>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900">
              Recent leave requests
            </h3>
            <Link
              href="/leave"
              className="text-sm font-medium text-teal-800 hover:text-teal-950"
            >
              View leave
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {data.leave.requests.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {item.employeeName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.type} · {item.days} day{item.days === 1 ? "" : "s"}
                  </p>
                </div>
                <Badge
                  variant={
                    item.status === "approved"
                      ? "success"
                      : item.status === "rejected"
                        ? "danger"
                        : "warning"
                  }
                >
                  {item.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-soft">
          <h3 className="text-base font-semibold text-slate-900">
            Attendance snapshot
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            March 2026 for your linked employee profile.
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-slate-500">Present</dt>
              <dd className="mt-1 text-xl font-semibold text-slate-900">
                {data.attendance.presentDays}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Leave</dt>
              <dd className="mt-1 text-xl font-semibold text-slate-900">
                {data.attendance.leaveDays}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Absent</dt>
              <dd className="mt-1 text-xl font-semibold text-slate-900">
                {data.attendance.absentDays}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Avg hours</dt>
              <dd className="mt-1 text-xl font-semibold text-slate-900">
                {data.attendance.averageHours.toFixed(1)}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: string;
  hint: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-soft transition hover:border-teal-700/30 hover:bg-white"
    >
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-sm text-slate-600">{hint}</p>
    </Link>
  );
}