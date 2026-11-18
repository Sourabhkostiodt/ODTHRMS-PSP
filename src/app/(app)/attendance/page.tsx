"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type { AttendanceSummary } from "@/lib/types";

export default function AttendancePage() {
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [monthLabel, setMonthLabel] = useState("March 2026");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{
        data: AttendanceSummary;
        meta: { monthLabel: string };
      }>("/api/attendance");
      setSummary(response.data);
      setMonthLabel(response.meta.monthLabel);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load attendance.",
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
        title="Attendance"
        description="Timesheet summary for the current demo month, including check-ins and exceptions."
      />

      {loading ? <LoadingState label="Loading attendance…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && !summary ? (
        <EmptyState
          title="No attendance rows yet"
          description="Attendance appears once the linked employee has punch data."
        />
      ) : null}

      {!loading && !error && summary ? (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Month" value={monthLabel} />
            <Stat label="Present days" value={String(summary.presentDays)} />
            <Stat label="Leave days" value={String(summary.leaveDays)} />
            <Stat
              label="Average hours"
              value={summary.averageHours.toFixed(1)}
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 shadow-soft">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Check in</th>
                    <th className="px-4 py-3 font-medium">Check out</th>
                    <th className="px-4 py-3 font-medium">Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.days.map((day) => (
                    <tr
                      key={day.date}
                      className="border-t border-slate-100 hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3 text-slate-800">
                        {formatDate(day.date)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            day.status === "present"
                              ? "success"
                              : day.status === "leave" ||
                                  day.status === "half_day"
                                ? "warning"
                                : day.status === "absent"
                                  ? "danger"
                                  : "secondary"
                          }
                        >
                          {day.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {day.checkIn ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {day.checkOut ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {day.workHours?.toFixed(1) ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-soft">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}