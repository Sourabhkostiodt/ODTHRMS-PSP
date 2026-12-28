"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { WorkspacePage } from "@/components/workspace-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError, refreshNotifications } from "@/lib/client-api";
import { asOfDate } from "@/lib/clock";
import { countLeaveWorkingDays, nextLeaveWorkingDay } from "@/lib/leave-days";
import { formatDate } from "@/lib/utils";
import type { Holiday, LeaveBalance, LeaveRequest, LeaveType } from "@/lib/types";

type LeavePayload = {
  balances: LeaveBalance[];
  mine: LeaveRequest[];
  team: LeaveRequest[];
  pendingForMe: LeaveRequest[];
  meta: { pendingCount: number; canApprove?: boolean };
  message?: string;
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900";

export default function LeavePage() {
  const [data, setData] = useState<LeavePayload | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<"apply" | "mine" | "approve">("apply");
  const [form, setForm] = useState({
    type: "casual" as LeaveType,
    from: asOfDate(),
    to: asOfDate(),
    reason: "",
  });
  const [comments, setComments] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [response, holidayResponse] = await Promise.all([
        apiFetch<LeavePayload>("/api/leave?scope=all"),
        apiFetch<{ data: Holiday[] }>("/api/holidays"),
      ]);
      setData(response);
      setHolidays(holidayResponse.data);
      const start = nextLeaveWorkingDay(asOfDate(), holidayResponse.data);
      setForm((current) =>
        current.reason
          ? current
          : {
              ...current,
              from: countLeaveWorkingDays(current.from, current.to, holidayResponse.data) > 0 ? current.from : start,
              to: countLeaveWorkingDays(current.from, current.to, holidayResponse.data) > 0 ? current.to : start,
            },
      );
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load leave.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const daysPreview = useMemo(
    () => countLeaveWorkingDays(form.from, form.to, holidays),
    [form.from, form.to, holidays],
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<LeavePayload>("/api/leave", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setData(response);
      setForm((current) => ({ ...current, reason: "" }));
      setTab("mine");
      setNotice(response.message ?? "Leave request submitted.");
      refreshNotifications();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not apply leave.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(requestId: string, decision: "approved" | "rejected" | "cancelled") {
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<LeavePayload>("/api/leave", {
        method: "PATCH",
        body: JSON.stringify({
          requestId,
          decision,
          comment: comments[requestId] ?? "",
        }),
      });
      setData(response);
      setNotice(response.message ?? "Leave updated.");
      refreshNotifications();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update leave.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading leave…" />;
  if (error || !data) return <ErrorState message={error ?? "Could not load leave."} onRetry={load} />;

  const list =
    tab === "mine" ? data.mine : tab === "approve" ? data.pendingForMe : data.mine;
  const casualLeft = data.balances.find((row) => row.type === "Casual leave")?.remaining ?? 0;
  const pendingMine = data.mine.filter((row) => row.status === "pending").length;

  return (
    <WorkspacePage
      title="Leave"
      description="Apply for time off, track balances, and approve team requests."
      hero={{
        variant: "leave",
        badge: "Time off",
        kicker: "Balances",
        title: "Plan leave with clear balances",
        description: "Apply for time off, track balances, and approve team requests in one place.",
        stats: [
          { label: "Casual left", value: casualLeft },
          { label: "My pending", value: pendingMine },
          { label: "To approve", value: data.meta.pendingCount },
        ],
        artStats: data.balances.map((row) => ({
          label: row.type,
          value: row.remaining,
        })),
      }}
      action={
        <div className="flex flex-wrap gap-2">
          <TabButton active={tab === "apply"} onClick={() => setTab("apply")}>
            Apply leave
          </TabButton>
          <TabButton active={tab === "mine"} onClick={() => setTab("mine")}>
            My requests
          </TabButton>
          <TabButton active={tab === "approve"} onClick={() => setTab("approve")}>
            Approvals ({data.meta.pendingCount})
          </TabButton>
        </div>
      }
    >
      {notice ? (
        <p className="mb-4 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:bg-orange-950/60 dark:text-orange-100">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        {data.balances.map((balance) => {
          const usedShare = Math.min(100, Math.round((balance.used / balance.entitled) * 100));
          return (
            <div key={balance.type} className={card}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{balance.type}</p>
              <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">
                {balance.remaining}
                <span className="ml-1 text-base font-medium text-slate-500 dark:text-slate-400">left</span>
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {balance.used} used of {balance.entitled}
                {balance.remaining < balance.entitled - balance.used
                  ? ` · ${balance.entitled - balance.used - balance.remaining} pending`
                  : ""}
              </p>
              <div className="mt-3 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-1.5 rounded-full bg-orange-700" style={{ width: `${usedShare}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {tab === "apply" ? (
        <form onSubmit={submit} className={`mt-4 grid gap-3 md:grid-cols-2 ${card}`}>
          <div className="space-y-1.5">
            <Label>Leave type</Label>
            <select
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value as LeaveType })}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="casual">Casual leave</option>
              <option value="sick">Sick leave</option>
              <option value="earned">Earned leave</option>
              <option value="unpaid">Unpaid leave</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Working days</Label>
            <p className="flex h-10 items-center rounded-md border border-dashed border-slate-300 px-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
              {daysPreview} day{daysPreview === 1 ? "" : "s"} (weekends and holidays skipped)
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>From</Label>
            <Input
              type="date"
              value={form.from}
              onChange={(event) => setForm({ ...form, from: event.target.value })}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <Input
              type="date"
              value={form.to}
              min={form.from}
              onChange={(event) => setForm({ ...form, to: event.target.value })}
              required
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label>Reason</Label>
            <textarea
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              rows={3}
              required
              placeholder="Why do you need this leave?"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={busy || daysPreview < 1}>
              {busy ? "Submitting…" : "Submit leave request"}
            </Button>
          </div>
        </form>
      ) : null}

      {tab !== "apply" ? (
        <section className="mt-4 space-y-3">
          {list.length === 0 ? (
            <EmptyState
              title={tab === "approve" ? "Nothing waiting on you" : "No leave requests yet"}
              description={
                tab === "approve"
                  ? "When someone on your team applies, their request shows up here."
                  : "Apply leave to see it in this list."
              }
            />
          ) : (
            list.map((item) => (
              <article key={item.id} className={card}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.employeeName}
                      </h4>
                      <Badge
                        variant={
                          item.status === "approved"
                            ? "success"
                            : item.status === "rejected" || item.status === "cancelled"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm capitalize text-slate-600 dark:text-slate-400">
                      {item.type} leave · {item.days} day{item.days === 1 ? "" : "s"}
                    </p>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{item.reason}</p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Approver: {item.approverName}
                      {item.approverComment ? ` — ${item.approverComment}` : ""}
                    </p>
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-400 sm:text-right">
                    <p>
                      {formatDate(item.from)}
                      {item.from !== item.to ? ` → ${formatDate(item.to)}` : ""}
                    </p>
                    <p className="mt-1 text-xs">Submitted {formatDate(item.submittedAt)}</p>
                  </div>
                </div>

                {tab === "approve" && item.status === "pending" ? (
                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <Input
                      value={comments[item.id] ?? ""}
                      onChange={(event) =>
                        setComments((current) => ({ ...current, [item.id]: event.target.value }))
                      }
                      placeholder="Optional comment"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busy} onClick={() => void decide(item.id, "approved")}>
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() => void decide(item.id, "rejected")}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ) : null}

                {tab === "mine" && item.status === "pending" ? (
                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void decide(item.id, "cancelled")}
                    >
                      Cancel request
                    </Button>
                  </div>
                ) : null}
              </article>
            ))
          )}
        </section>
      ) : null}
    </WorkspacePage>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-full bg-orange-800 px-3 py-1.5 text-xs font-medium text-white dark:bg-orange-700"
          : "rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
      }
    >
      {children}
    </button>
  );
}
