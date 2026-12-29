"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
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
  decided: LeaveRequest[];
  meta: { pendingCount: number; canApply: boolean; canApprove: boolean };
  request?: LeaveRequest;
  message?: string;
};

type LeaveTab = "apply" | "mine" | "approve";
type Notice = { kind: "success" | "error"; text: string };

const RECENT_DECISIONS = 10;

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900";

export default function LeavePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading leave…" />}>
      <LeaveContent />
    </Suspense>
  );
}

function LeaveContent() {
  const requestedTab = useSearchParams().get("tab");
  const [data, setData] = useState<LeavePayload | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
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

  /** Pick up requests and decisions made by other people without replacing the page. */
  const refresh = useCallback(async () => {
    try {
      setData(await apiFetch<LeavePayload>("/api/leave?scope=all"));
    } catch {
      // Keep the current list; the next action reports any problem.
    }
  }, []);

  useEffect(() => {
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  // The buttons can sit below the message, so bring each new message into view.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  function openTab(next: LeaveTab) {
    window.history.replaceState(null, "", `/leave?tab=${next}`);
  }

  function selectTab(next: LeaveTab) {
    setNotice(null);
    openTab(next);
    void refresh();
  }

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
      openTab("mine");
      setNotice({
        kind: "success",
        text: `${response.message ?? "Leave request submitted."} Waiting on ${response.request?.approverName ?? "your approver"}.`,
      });
      refreshNotifications();
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiRequestError ? err.message : "Could not apply leave.",
      });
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
      setComments((current) => ({ ...current, [requestId]: "" }));
      setNotice({ kind: "success", text: response.message ?? "Leave updated." });
      refreshNotifications();
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiRequestError ? err.message : "Could not update leave.",
      });
      void refresh();
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading leave…" />;
  if (error || !data) return <ErrorState message={error ?? "Could not load leave."} onRetry={load} />;

  const tabs: { id: LeaveTab; label: string }[] = [
    ...(data.meta.canApply ? [{ id: "apply" as const, label: "Apply leave" }] : []),
    { id: "mine", label: "My requests" },
    ...(data.meta.canApprove
      ? [{ id: "approve" as const, label: `Approvals (${data.meta.pendingCount})` }]
      : []),
  ];
  const tab = tabs.find((item) => item.id === requestedTab)?.id ?? tabs[0].id;
  const list = tab === "approve" ? data.pendingForMe : data.mine;
  const intro = data.meta.canApprove
    ? "Apply for time off, track balances, and approve team requests."
    : "Apply for time off and track your balances and requests.";

  return (
    <WorkspacePage
      title="Leave"
      description={intro}
    >
      <div role="tablist" aria-label="Leave sections" className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <TabButton key={item.id} active={tab === item.id} onClick={() => selectTab(item.id)}>
            {item.label}
          </TabButton>
        ))}
      </div>

      {notice ? (
        <p
          ref={noticeRef}
          role={notice.kind === "error" ? "alert" : "status"}
          className={
            notice.kind === "error"
              ? "mt-3 scroll-mt-36 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:bg-rose-950/60 dark:text-rose-100"
              : "mt-3 scroll-mt-36 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100"
          }
        >
          {notice.text}
        </p>
      ) : null}

      {tab === "apply" ? (
        <form onSubmit={submit} className={`mt-4 grid gap-3 md:grid-cols-2 ${card}`}>
          <div className="space-y-1.5">
            <Label htmlFor="leave-type">Leave type</Label>
            <select
              id="leave-type"
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value as LeaveType })}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="casual">Casual leave</option>
              <option value="sick">Sick leave</option>
              <option value="earned">Earned leave</option>
              <option value="unpaid">Unpaid leave</option>
              <option value="maternity">Maternity leave</option>
              <option value="paternity">Paternity leave</option>
              <option value="comp_off">Comp off</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Working days</Label>
            <p className="flex h-10 items-center rounded-md border border-dashed border-slate-300 px-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
              {daysPreview} day{daysPreview === 1 ? "" : "s"} (weekends and holidays skipped)
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="leave-from">From</Label>
            <Input
              id="leave-from"
              type="date"
              value={form.from}
              onChange={(event) => {
                const from = event.target.value;
                setForm({ ...form, from, to: form.to < from ? from : form.to });
              }}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="leave-to">To</Label>
            <Input
              id="leave-to"
              type="date"
              value={form.to}
              min={form.from}
              onChange={(event) => setForm({ ...form, to: event.target.value })}
              required
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="leave-reason">Reason</Label>
            <textarea
              id="leave-reason"
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              rows={3}
              required
              minLength={5}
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
                  : data.meta.canApply
                    ? "Apply leave to see it in this list."
                    : "Your roles are read-only here, so there is nothing to apply for."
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

      {tab === "approve" && data.decided.length > 0 ? (
        <section className={`mt-4 ${card}`}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent decisions</h3>
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {data.decided.slice(0, RECENT_DECISIONS).map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100">{item.employeeName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="capitalize">{item.type}</span> leave · {formatDate(item.from)}
                    {item.from !== item.to ? ` → ${formatDate(item.to)}` : ""}
                    {item.status === "cancelled" ? "" : ` · by ${item.approverName}`}
                    {item.approverComment ? ` — ${item.approverComment}` : ""}
                  </p>
                </div>
                <Badge variant={item.status === "approved" ? "success" : "danger"}>{item.status}</Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {data.balances.map((balance) => {
          const usedShare = balance.entitled
            ? Math.min(100, Math.round((balance.used / balance.entitled) * 100))
            : 0;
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
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={
        active
          ? "rounded-full border border-orange-800 bg-orange-800 px-4 py-2 text-sm font-medium text-white dark:border-orange-700 dark:bg-orange-700"
          : "rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
      }
    >
      {children}
    </button>
  );
}
