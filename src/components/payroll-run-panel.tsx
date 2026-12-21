"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Banknote, Check, Download, FileText, Landmark, Send } from "lucide-react";
import { LoadingState, ErrorState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { MaskedAchSettings, RunDetail, RunStatus, RunSummary } from "@/lib/payroll-runs";

type BankRow = {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  bank: RunDetail["items"][number]["bank"];
};

type Access = {
  canView: boolean;
  canPrepare: boolean;
  canApprove: boolean;
  canExport: boolean;
  canConfigure: boolean;
};

type Overview = {
  runs: RunSummary[];
  months: { month: string; payPeriod: string; hasActiveRun: boolean }[];
  settings: MaskedAchSettings;
  settingsIssues: string[];
  employees: BankRow[];
  access: Access;
};

const STEPS: { status: RunStatus; label: string }[] = [
  { status: "draft", label: "Prepared" },
  { status: "approved", label: "Approved" },
  { status: "ach_generated", label: "ACH file" },
  { status: "sent_to_bank", label: "Sent to bank" },
  { status: "released", label: "Released" },
];

const STATUS_LABEL: Record<RunStatus, string> = {
  draft: "Draft",
  approved: "Approved",
  ach_generated: "ACH file ready",
  sent_to_bank: "Sent to bank",
  released: "Released",
  cancelled: "Cancelled",
};

const STATUS_VARIANT: Record<RunStatus, "default" | "secondary" | "success" | "warning" | "danger"> = {
  draft: "secondary",
  approved: "default",
  ach_generated: "warning",
  sent_to_bank: "warning",
  released: "success",
  cancelled: "danger",
};

const EVENT_LABEL: Record<string, string> = {
  created: "Pay run prepared",
  approved: "Approved",
  ach_generated: "ACH file generated",
  ach_downloaded: "ACH file downloaded",
  sent_to_bank: "Marked as sent to bank",
  released: "Released",
  cancelled: "Cancelled",
};

function errorText(error: unknown, fallback: string) {
  return error instanceof ApiRequestError ? error.message : fallback;
}

function money(cents: number) {
  return formatCurrency(cents / 100);
}

function defaultEffectiveDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function PayrollRunPanel() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newMonth, setNewMonth] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(defaultEffectiveDate);
  const [sentRef, setSentRef] = useState("");
  const [releaseRef, setReleaseRef] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const loadOverview = useCallback(async () => {
    const data = await apiFetch<Overview>("/api/payroll/runs");
    setOverview(data);
    setNewMonth((current) => current || data.months.find((row) => !row.hasActiveRun)?.month || "");
    return data;
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    const response = await apiFetch<{ data: RunDetail }>(`/api/payroll/runs/${id}`);
    setDetail(response.data);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await loadOverview();
        if (active && data.runs[0]) setSelectedId((current) => current ?? data.runs[0].id);
      } catch (err) {
        if (active) setError(errorText(err, "Could not load pay runs."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let active = true;
    loadDetail(selectedId).catch((err) => {
      if (active) setError(errorText(err, "Could not load this pay run."));
    });
    return () => {
      active = false;
    };
  }, [selectedId, loadDetail]);

  async function run<T>(task: () => Promise<T>, success?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await task();
      if (success) setNotice(success);
      return result;
    } catch (err) {
      setError(errorText(err, "That action failed. Try again."));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  async function createRun() {
    if (!newMonth) return;
    const created = await run(
      () =>
        apiFetch<{ data: RunSummary }>("/api/payroll/runs", {
          method: "POST",
          body: JSON.stringify({ month: newMonth }),
        }),
      "Pay run prepared. Review it, then send it for approval.",
    );
    if (created) {
      const data = await loadOverview();
      setNewMonth(data.months.find((row) => !row.hasActiveRun)?.month ?? "");
      setSelectedId(created.data.id);
    }
  }

  async function act(
    action: "approve" | "generate_ach" | "mark_sent" | "release" | "cancel",
    success: string,
    extra: Record<string, string> = {},
  ) {
    if (!detail) return;
    const result = await run(
      () =>
        apiFetch<{ data: RunDetail }>(`/api/payroll/runs/${detail.id}`, {
          method: "POST",
          body: JSON.stringify({ action, ...extra }),
        }),
      success,
    );
    if (result) {
      setDetail(result.data);
      await loadOverview();
    }
  }

  const access = overview?.access;
  const stepIndex = detail ? STEPS.findIndex((step) => step.status === detail.status) : -1;
  const readyEmployees = useMemo(
    () => overview?.employees.filter((row) => row.bank.state === "ok").length ?? 0,
    [overview],
  );

  const bannerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (notice || error) bannerRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [notice, error]);

  if (loading) return <LoadingState label="Loading pay runs…" />;
  if (!overview || !access) return <ErrorState message={error ?? "Pay runs are unavailable."} />;

  const setupIncomplete = overview.settingsIssues.length > 0;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
        <div className="flex flex-wrap items-start gap-3">
          <Banknote className="mt-0.5 h-5 w-5 text-orange-800 dark:text-orange-300" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Release salaries by ACH
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Prepare the month, have a second person approve it, create a NACHA ACH file, upload it to your
              bank, then record the bank confirmation. Net pay is written to the file as-is, so make sure the
              payout currency matches your ACH bank account (USD).
            </p>
          </div>
        </div>
      </div>

      <div ref={bannerRef} className="space-y-3 scroll-mt-24">
        {error ? (
          <p role="alert" className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
            {notice}
          </p>
        ) : null}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-4">
          {access.canPrepare ? (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
              <Label htmlFor="run-month">Start a pay run</Label>
              <div className="mt-2 flex gap-2">
                <select
                  id="run-month"
                  value={newMonth}
                  onChange={(event) => setNewMonth(event.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="">Select month</option>
                  {overview.months.map((row) => (
                    <option key={row.month} value={row.month} disabled={row.hasActiveRun}>
                      {row.payPeriod}
                      {row.hasActiveRun ? " (run exists)" : ""}
                    </option>
                  ))}
                </select>
                <Button size="sm" className="h-10" disabled={!newMonth || busy} onClick={createRun}>
                  Prepare
                </Button>
              </div>
            </section>
          ) : null}

          <section className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-soft">
            <div className="border-b border-slate-100 dark:border-slate-800 px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
              Pay runs
            </div>
            {overview.runs.length === 0 ? (
              <p className="px-4 py-6 text-sm text-slate-500 dark:text-slate-400">No pay runs yet.</p>
            ) : (
              <ul>
                {overview.runs.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(row.id);
                        setShowPreview(false);
                      }}
                      className={
                        row.id === selectedId
                          ? "flex w-full items-start justify-between gap-3 bg-orange-50 dark:bg-orange-950/70 px-4 py-3 text-left"
                          : "flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70"
                      }
                    >
                      <span>
                        <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">{row.payPeriod}</span>
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                          {row.employees} employees · {formatCurrency(row.totalNet)}
                        </span>
                      </span>
                      <Badge variant={STATUS_VARIANT[row.status]}>{STATUS_LABEL[row.status]}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        <div className="space-y-4">
          {setupIncomplete ? (
            <div role="note" className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
              <p className="font-medium">ACH setup is incomplete</p>
              <p className="mt-1">{overview.settingsIssues[0]} Complete the bank setup below before creating a file.</p>
            </div>
          ) : null}

          {detail ? (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {detail.payPeriod} pay run
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Prepared by {detail.createdByName} on {formatDate(detail.createdAt)}
                  </p>
                </div>
                <Badge variant={STATUS_VARIANT[detail.status]}>{STATUS_LABEL[detail.status]}</Badge>
              </div>

              {detail.status !== "cancelled" ? (
                <ol className="mt-4 grid grid-cols-5 gap-1" aria-label="Pay run progress">
                  {STEPS.map((step, index) => {
                    const done = index < stepIndex || detail.status === "released";
                    const current = index === stepIndex && detail.status !== "released";
                    return (
                      <li key={step.status} className="min-w-0">
                        <div
                          className={
                            done
                              ? "h-1.5 rounded-full bg-emerald-600"
                              : current
                                ? "h-1.5 rounded-full bg-orange-700"
                                : "h-1.5 rounded-full bg-slate-200 dark:bg-slate-700"
                          }
                        />
                        <p
                          className={
                            current
                              ? "mt-1.5 truncate text-[11px] font-medium text-orange-800 dark:text-orange-300"
                              : "mt-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400"
                          }
                        >
                          {done ? <Check className="mr-0.5 inline h-3 w-3" aria-hidden /> : null}
                          {step.label}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">
                  Cancelled: {detail.cancelledReason}
                </p>
              )}

              <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Employees" value={String(detail.employees)} />
                <Metric label="Net payout" value={formatCurrency(detail.totalNet)} />
                <Metric label="Ready to pay" value={`${detail.readyCount}`} />
                <Metric label="Missing bank details" value={`${detail.blockedCount}`} tone={detail.blockedCount ? "warn" : undefined} />
              </dl>

              <RunActions
                detail={detail}
                access={access}
                busy={busy}
                setupIncomplete={setupIncomplete}
                effectiveDate={effectiveDate}
                setEffectiveDate={setEffectiveDate}
                sentRef={sentRef}
                setSentRef={setSentRef}
                releaseRef={releaseRef}
                setReleaseRef={setReleaseRef}
                onAct={act}
              />

              {detail.ach ? (
                <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                        <FileText className="h-4 w-4 shrink-0" aria-hidden />
                        <span className="truncate">{detail.ach.fileName}</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {detail.ach.entryCount} entries · credits {money(detail.ach.totalCreditCents)} · effective{" "}
                        {formatDate(detail.ach.effectiveDate)}
                        {detail.ach.includesOffset ? " · includes balancing debit" : ""}
                      </p>
                      <p className="mt-1 break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        SHA-256 {detail.ach.sha256}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setShowPreview((value) => !value)}>
                        {showPreview ? "Hide preview" : "Preview"}
                      </Button>
                      {access.canExport ? (
                        <Button size="sm" asChild>
                          <a href={`/api/payroll/runs/${detail.id}/ach`} download>
                            <Download className="h-4 w-4" aria-hidden /> Download .ach
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {detail.ach.excluded.length ? (
                    <div className="mt-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                      <p className="font-medium">{detail.ach.excluded.length} employees were left out of the file</p>
                      <ul className="mt-1 list-disc pl-4">
                        {detail.ach.excluded.map((row) => (
                          <li key={row.employeeId}>
                            {row.employeeName}: {row.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {showPreview ? (
                    <pre
                      tabIndex={0}
                      aria-label="ACH file preview with masked account numbers"
                      className="mt-3 max-h-72 overflow-auto rounded-lg bg-slate-950 p-3 text-[10px] leading-4 text-slate-100"
                    >
                      {detail.ach.preview}
                    </pre>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">Employee</th>
                      <th scope="col" className="px-3 py-2 font-medium">Bank account</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Net pay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detail.items.map((item) => {
                      const left = detail.ach?.excluded.some((row) => row.employeeId === item.employeeId);
                      return (
                        <tr key={item.employeeId}>
                          <td className="px-3 py-2">
                            <span className="block font-medium text-slate-900 dark:text-slate-100">{item.employeeName}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{item.employeeCode}</span>
                          </td>
                          <td className="px-3 py-2">
                            {item.bank.state === "ok" ? (
                              <span className="text-slate-700 dark:text-slate-300">
                                {item.bank.accountType} {item.bank.accountMasked}
                              </span>
                            ) : (
                              <Badge variant="warning">{item.bank.reason}</Badge>
                            )}
                            {item.salaryHold ? <Badge variant="danger" className="ml-2">{item.salaryHold}</Badge> : null}
                            {left ? <Badge variant="danger" className="ml-2">Not in file</Badge> : null}
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-slate-900 dark:text-slate-100">
                            {formatCurrency(item.netPay)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4">
                <h4 className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Activity</h4>
                <ol className="mt-2 space-y-2">
                  {[...detail.events].reverse().map((event, index) => (
                    <li key={`${event.at}-${index}`} className="text-sm text-slate-700 dark:text-slate-300">
                      <span className="font-medium">{EVENT_LABEL[event.action] ?? event.action}</span>
                      {event.note ? <span className="text-slate-500 dark:text-slate-400"> · {event.note}</span> : null}
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {event.byName} · {formatDate(event.at)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 px-6 py-12 text-center text-sm text-slate-600 dark:text-slate-400">
              {access.canPrepare
                ? "Choose a month and select Prepare to start the first pay run."
                : "No pay run is selected."}
            </div>
          )}

          <AchSetup
            key={JSON.stringify(overview.settings)}
            overview={overview}
            readyEmployees={readyEmployees}
            busy={busy}
            error={error}
            run={run}
            onChanged={async () => {
              await loadOverview();
              if (selectedId) await loadDetail(selectedId);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: "warn" }) {
  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5">
      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</dt>
      <dd
        className={
          tone === "warn"
            ? "mt-1 text-lg font-semibold text-amber-700 dark:text-amber-300"
            : "mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function RunActions({
  detail,
  access,
  busy,
  setupIncomplete,
  effectiveDate,
  setEffectiveDate,
  sentRef,
  setSentRef,
  releaseRef,
  setReleaseRef,
  onAct,
}: {
  detail: RunDetail;
  access: Access;
  busy: boolean;
  setupIncomplete: boolean;
  effectiveDate: string;
  setEffectiveDate: (value: string) => void;
  sentRef: string;
  setSentRef: (value: string) => void;
  releaseRef: string;
  setReleaseRef: (value: string) => void;
  onAct: (
    action: "approve" | "generate_ach" | "mark_sent" | "release" | "cancel",
    success: string,
    extra?: Record<string, string>,
  ) => Promise<void>;
}) {
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  const canCancel =
    (access.canPrepare || access.canApprove) &&
    (detail.status === "draft" || detail.status === "approved" || detail.status === "ach_generated");

  return (
    <div className="mt-4 space-y-3">
      {detail.status === "draft" ? (
        access.canApprove ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              disabled={busy || detail.readyCount === 0 || detail.salaryHoldCount > 0}
              onClick={() => onAct("approve", "Pay run approved.")}
            >
              <Check className="h-4 w-4" aria-hidden /> Approve pay run
            </Button>
            {detail.salaryHoldCount > 0 ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {detail.salaryHoldCount} employee{detail.salaryHoldCount === 1 ? "" : "s"} have unverified salaries. Resolve them under Salary setup.
              </p>
            ) : detail.readyCount === 0 ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">Add employee bank details first.</p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                The person who prepared the run cannot approve it.
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400">Waiting for a payroll approver to approve this run.</p>
        )
      ) : null}

      {(detail.status === "approved" || detail.status === "ach_generated") && access.canExport ? (
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="effective-date">Bank settlement date</Label>
            <Input
              id="effective-date"
              type="date"
              value={effectiveDate}
              onChange={(event) => setEffectiveDate(event.target.value)}
              className="mt-1.5 w-44"
            />
          </div>
          <Button
            disabled={busy || setupIncomplete}
            onClick={() =>
              onAct(
                "generate_ach",
                detail.status === "ach_generated" ? "ACH file regenerated." : "ACH file created. Download it and upload it to your bank.",
                { effectiveDate },
              )
            }
          >
            <FileText className="h-4 w-4" aria-hidden />
            {detail.status === "ach_generated" ? "Regenerate ACH file" : "Generate ACH file"}
          </Button>
          {setupIncomplete ? <p className="text-xs text-amber-700 dark:text-amber-300">Finish the ACH setup first.</p> : null}
        </div>
      ) : null}

      {detail.status === "ach_generated" && access.canExport ? (
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
          <div className="min-w-48 flex-1">
            <Label htmlFor="sent-ref">Bank upload reference</Label>
            <Input
              id="sent-ref"
              value={sentRef}
              onChange={(event) => setSentRef(event.target.value)}
              placeholder="Batch or upload ID from your bank portal"
              className="mt-1.5"
            />
          </div>
          <Button
            variant="secondary"
            disabled={busy || !sentRef.trim()}
            onClick={() => onAct("mark_sent", "Marked as sent to the bank.", { reference: sentRef })}
          >
            <Send className="h-4 w-4" aria-hidden /> Mark as sent to bank
          </Button>
        </div>
      ) : null}

      {detail.status === "sent_to_bank" ? (
        <div className="space-y-2">
          {detail.bankSubmission ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sent by {detail.bankSubmission.byName} · reference {detail.bankSubmission.reference}
            </p>
          ) : null}
          {access.canApprove ? (
            <div className="flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
              <div className="min-w-48 flex-1">
                <Label htmlFor="release-ref">Bank confirmation reference</Label>
                <Input
                  id="release-ref"
                  value={releaseRef}
                  onChange={(event) => setReleaseRef(event.target.value)}
                  placeholder="Confirmation once the bank accepts the file"
                  className="mt-1.5"
                />
              </div>
              <Button
                disabled={busy || !releaseRef.trim()}
                onClick={() => onAct("release", "Pay run released. Salaries are on their way.", { reference: releaseRef })}
              >
                <Landmark className="h-4 w-4" aria-hidden /> Confirm release
              </Button>
            </div>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-400">Waiting for the bank confirmation to be recorded.</p>
          )}
        </div>
      ) : null}

      {detail.status === "released" && detail.release ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-300">
          Released by {detail.release.byName} on {formatDate(detail.release.at)} · confirmation {detail.release.confirmationRef}
        </p>
      ) : null}

      {canCancel ? (
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setCancelReason("")}>
          Cancel pay run
        </Button>
      ) : null}
      <Modal
        open={cancelReason !== null}
        title={`Cancel the ${detail.payPeriod} pay run?`}
        description="The run is closed and its month is unlocked, so salaries can change and a new run can be prepared."
        onClose={() => setCancelReason(null)}
      >
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const reason = (cancelReason ?? "").trim();
            if (!reason) return;
            await onAct("cancel", "Pay run cancelled.", { reason });
            setCancelReason(null);
          }}
        >
          <Label htmlFor="cancel-reason">Reason</Label>
          <Input
            id="cancel-reason"
            value={cancelReason ?? ""}
            onChange={(event) => setCancelReason(event.target.value)}
            placeholder="e.g. Wrong month, salary correction needed"
            className="mt-1.5"
          />
          <div className="mt-4 flex gap-2">
            <Button type="submit" size="sm" variant="danger" disabled={busy || !(cancelReason ?? "").trim()}>
              Cancel pay run
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setCancelReason(null)}>
              Keep pay run
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function AchSetup({
  overview,
  readyEmployees,
  busy,
  error,
  run,
  onChanged,
}: {
  overview: Overview;
  readyEmployees: number;
  busy: boolean;
  error: string | null;
  run: <T>(task: () => Promise<T>, success?: string) => Promise<T | undefined>;
  onChanged: () => Promise<void>;
}) {
  const canConfigure = overview.access.canConfigure;
  const [open, setOpen] = useState(overview.settingsIssues.length > 0);
  const [form, setForm] = useState({
    companyName: overview.settings.companyName,
    companyId: overview.settings.companyId,
    immediateOrigin: overview.settings.immediateOrigin,
    bankName: overview.settings.bankName,
    bankRoutingNumber: overview.settings.bankRoutingNumber,
    fundingAccountNumber: "",
    fundingAccountType: overview.settings.fundingAccountType,
    entryDescription: overview.settings.entryDescription,
    includeOffset: overview.settings.includeOffset,
  });
  const [attempted, setAttempted] = useState(false);
  const [bankForm, setBankForm] = useState<{
    employeeId: string;
    routingNumber: string;
    accountNumber: string;
    accountType: "checking" | "savings";
  } | null>(null);

  function field(key: keyof typeof form, label: string, hint?: string) {
    return (
      <div>
        <Label htmlFor={`ach-${key}`}>{label}</Label>
        <Input
          id={`ach-${key}`}
          value={String(form[key])}
          disabled={!canConfigure}
          onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
          className="mt-1.5"
        />
        {hint ? <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p> : null}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="block text-base font-semibold text-slate-900 dark:text-slate-100">ACH bank setup</span>
          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
            Company funding account and employee deposit details · {readyEmployees} of {overview.employees.length} employees ready
          </span>
        </span>
        <Badge variant={overview.settingsIssues.length ? "warning" : "success"}>
          {overview.settingsIssues.length ? "Needs setup" : "Ready"}
        </Badge>
      </button>

      {open ? (
        <div className="mt-4 space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {field("companyName", "Company name on file (16 chars)")}
            {field("companyId", "Company ID", "10 characters, usually 1 + your 9-digit EIN.")}
            {field("immediateOrigin", "Immediate origin", "10 digits provided by your bank.")}
            {field("bankName", "Originating bank")}
            {field("bankRoutingNumber", "Bank routing number", "9-digit ABA number.")}
            <div>
              <Label htmlFor="ach-funding">Funding account number</Label>
              <Input
                id="ach-funding"
                value={form.fundingAccountNumber}
                disabled={!canConfigure}
                placeholder={overview.settings.fundingAccountMasked || "4-17 digits"}
                onChange={(event) => setForm((current) => ({ ...current, fundingAccountNumber: event.target.value }))}
                className="mt-1.5"
                autoComplete="off"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Leave blank to keep the saved account.</p>
            </div>
            {field("entryDescription", "Statement description", "Shown to employees, e.g. PAYROLL.")}
            <div>
              <Label htmlFor="ach-funding-type">Funding account type</Label>
              <select
                id="ach-funding-type"
                value={form.fundingAccountType}
                disabled={!canConfigure}
                onChange={(event) =>
                  setForm((current) => ({ ...current, fundingAccountType: event.target.value as "checking" | "savings" }))
                }
                className="mt-1.5 h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="checking">Checking</option>
                <option value="savings">Savings</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.includeOffset}
              disabled={!canConfigure}
              onChange={(event) => setForm((current) => ({ ...current, includeOffset: event.target.checked }))}
            />
            Add a balancing debit to the company account inside the file
          </label>
          {overview.settingsIssues.length ? (
            <ul className="list-disc pl-5 text-xs text-amber-800 dark:text-amber-200">
              {overview.settingsIssues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : null}
          {canConfigure ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={async () => {
                  const saved = await run(
                    () => apiFetch("/api/payroll/ach/settings", { method: "PUT", body: JSON.stringify(form) }),
                    "ACH settings saved.",
                  );
                  if (saved) {
                    setForm((current) => ({ ...current, fundingAccountNumber: "" }));
                    await onChanged();
                  }
                }}
              >
                Save settings
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  const filled = await run(
                    () => apiFetch<{ employeesFilled: number }>("/api/payroll/ach/sample", { method: "POST" }),
                    "Sandbox bank details loaded. Replace them with real details before paying anyone.",
                  );
                  if (filled) await onChanged();
                }}
              >
                Load sandbox test data
              </Button>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">Only payroll administrators can change bank details.</p>
          )}

          <div>
            <h4 className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
              Employee deposit accounts
            </h4>
            <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[520px] text-left text-sm">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.employees.map((row) => (
                    <tr key={row.employeeId}>
                      <td className="px-3 py-2">
                        <span className="block font-medium text-slate-900 dark:text-slate-100">{row.employeeName}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{row.employeeCode}</span>
                      </td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                        {row.bank.state === "ok" ? (
                          `${row.bank.accountType} ${row.bank.accountMasked}`
                        ) : (
                          <Badge variant="warning">{row.bank.reason}</Badge>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {canConfigure ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setAttempted(false);
                              setBankForm({
                                employeeId: row.employeeId,
                                routingNumber: "",
                                accountNumber: "",
                                accountType: "checking",
                              });
                            }}
                          >
                            {row.bank.state === "ok" ? "Replace" : "Add"}
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Modal
              open={Boolean(bankForm)}
              title={`Deposit account · ${overview.employees.find((row) => row.employeeId === bankForm?.employeeId)?.employeeName ?? ""}`}
              description="Used for the ACH credit. Account numbers are stored securely and only shown masked."
              onClose={() => setBankForm(null)}
            >
            {bankForm ? (
              <form
                className="grid gap-3 sm:grid-cols-3"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setAttempted(true);
                  const saved = await run(
                    () => apiFetch("/api/payroll/ach/bank", { method: "PUT", body: JSON.stringify(bankForm) }),
                    "Bank details saved.",
                  );
                  if (saved) {
                    setBankForm(null);
                    await onChanged();
                  }
                }}
              >
                <div>
                  <Label htmlFor="bank-routing">Routing number</Label>
                  <Input
                    id="bank-routing"
                    inputMode="numeric"
                    maxLength={9}
                    value={bankForm.routingNumber}
                    onChange={(event) => setBankForm({ ...bankForm, routingNumber: event.target.value })}
                    className="mt-1.5"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <Label htmlFor="bank-account">Account number</Label>
                  <Input
                    id="bank-account"
                    inputMode="numeric"
                    maxLength={17}
                    value={bankForm.accountNumber}
                    onChange={(event) => setBankForm({ ...bankForm, accountNumber: event.target.value })}
                    className="mt-1.5"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <Label htmlFor="bank-type">Account type</Label>
                  <select
                    id="bank-type"
                    value={bankForm.accountType}
                    onChange={(event) =>
                      setBankForm({ ...bankForm, accountType: event.target.value as "checking" | "savings" })
                    }
                    className="mt-1.5 h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="checking">Checking</option>
                    <option value="savings">Savings</option>
                  </select>
                </div>
                {error && attempted ? (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200 sm:col-span-3">
                    {error}
                  </p>
                ) : null}
                <div className="flex items-end gap-2 sm:col-span-3">
                  <Button type="submit" size="sm" disabled={busy}>
                    {busy ? "Saving…" : "Save"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setBankForm(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : null}
            </Modal>
          </div>
        </div>
      ) : null}
    </section>
  );
}
