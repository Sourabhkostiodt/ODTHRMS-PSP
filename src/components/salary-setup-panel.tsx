"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, ClipboardCheck } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { apiFetch, ApiRequestError, refreshNotifications } from "@/lib/client-api";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { SalaryRevision, SalaryRow } from "@/lib/salary-structures";

type Access = {
  canView: boolean;
  canPrepare: boolean;
  canApprove: boolean;
  canExport: boolean;
  canConfigure: boolean;
};

type Summary = {
  employees: number;
  verified: number;
  needsVerification: number;
  pendingChanges: number;
  totalMonthlyGross: number;
  totalMonthlyNet: number;
  totalAnnualCtc: number;
};

type Snapshot = {
  company: string;
  rows: SalaryRow[];
  summary: Summary;
  revisions: SalaryRevision[];
  access: Access;
  youId: string;
  youEmployeeId: string;
  message?: string;
};

type FormState = {
  employeeId: string;
  basic: string;
  hra: string;
  specialAllowance: string;
  monthlyTds: string;
  monthlyPt: string;
  effectiveMonth: string;
  reason: string;
};

const STATE_BADGE = {
  verified: { label: "Verified", variant: "success" },
  unverified: { label: "Not verified", variant: "warning" },
  changed: { label: "Changed, re-verify", variant: "danger" },
} as const;

function nextMonth() {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string) {
  return formatDate(`${month}-01`).replace(/^\d+\s/, "");
}

function preview(form: FormState) {
  const basic = Number(form.basic) || 0;
  const gross = basic + (Number(form.hra) || 0) + (Number(form.specialAllowance) || 0);
  const pf = Math.round(basic * 0.12);
  const net = gross - pf - (Number(form.monthlyPt) || 0) - (Number(form.monthlyTds) || 0);
  const ctc = (gross + pf + Math.round(basic * 0.0481)) * 12;
  return { gross, pf, net, ctc };
}

export function SalarySetupPanel() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "needs" | "pending" | "verified">("all");
  const [form, setForm] = useState<FormState | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; note: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<Snapshot>("/api/payroll/salary"));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not load salary structures.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const next = await apiFetch<Snapshot>("/api/payroll/salary", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setData(next);
      if (next.message) setNotice(next.message);
      refreshNotifications();
      return true;
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "That action failed. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const rows = useMemo(() => {
    if (!data) return [];
    const text = query.trim().toLowerCase();
    return data.rows.filter((row) => {
      if (text && !`${row.employeeName} ${row.employeeCode} ${row.department}`.toLowerCase().includes(text)) return false;
      if (filter === "needs") return row.verification.state !== "verified";
      if (filter === "pending") return Boolean(row.pendingRevisionId);
      if (filter === "verified") return row.verification.state === "verified";
      return true;
    });
  }, [data, query, filter]);

  const bannerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if ((notice || error) && !form) bannerRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [notice, error, form]);

  if (loading) return <LoadingState label="Loading salary structures…" />;
  if (!data) return <ErrorState message={error ?? "Salary setup is unavailable."} onRetry={load} />;

  const { access, summary } = data;
  const pending = data.revisions.filter((row) => row.status === "pending");
  const decided = data.revisions.filter((row) => row.status !== "pending").slice(0, 8);
  const result = form ? preview(form) : null;

  function startEdit(row: SalaryRow) {
    setError(null);
    setNotice(null);
    setForm({
      employeeId: row.employeeId,
      basic: String(row.basic),
      hra: String(row.hra),
      specialAllowance: String(row.specialAllowance),
      monthlyTds: String(row.monthlyTds),
      monthlyPt: String(row.monthlyPt),
      effectiveMonth: nextMonth(),
      reason: "",
    });
  }

  function numberField(key: keyof FormState, label: string) {
    return (
      <div>
        <Label htmlFor={`sal-${key}`}>{label}</Label>
        <Input
          id={`sal-${key}`}
          inputMode="numeric"
          value={form ? form[key] : ""}
          onChange={(event) => setForm((current) => (current ? { ...current, [key]: event.target.value.replace(/\D/g, "") } : current))}
          className="mt-1.5"
        />
      </div>
    );
  }

  const editingRow = form ? data.rows.find((row) => row.employeeId === form.employeeId) : null;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
        <div className="flex items-start gap-3">
          <ClipboardCheck className="mt-0.5 h-5 w-5 text-orange-800 dark:text-orange-300" aria-hidden />
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Salary setup · {data.company}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Salary structures for every employee of this company. A payroll preparer proposes changes, a different
              approver reviews them, and every salary must be verified before a pay run can be approved.
            </p>
          </div>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Stat label="Employees" value={String(summary.employees)} />
          <Stat label="Verified" value={`${summary.verified} of ${summary.employees}`} />
          <Stat label="Need verification" value={String(summary.needsVerification)} warn={summary.needsVerification > 0} />
          <Stat label="Changes awaiting review" value={String(summary.pendingChanges)} warn={summary.pendingChanges > 0} />
          <Stat label="Monthly gross" value={formatCurrency(summary.totalMonthlyGross)} />
        </dl>
      </div>

      <div ref={bannerRef} className="space-y-3 scroll-mt-24">
        {error && !form ? (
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

      {pending.length ? (
        <section className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20 p-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Changes awaiting review</h3>
          <ul className="mt-3 space-y-3">
            {pending.map((row) => {
              const mine = row.proposedById === data.youId;
              const ownPay = row.employeeId === data.youEmployeeId;
              return (
                <li key={row.id} className="rounded-xl bg-white dark:bg-slate-900 p-3 shadow-soft">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {row.employeeName} <span className="text-xs text-slate-500 dark:text-slate-400">{row.employeeCode}</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Net {formatCurrency(row.before.monthlyNet)} → <strong>{formatCurrency(row.after.monthlyNet)}</strong> · Gross{" "}
                        {formatCurrency(row.before.monthlyGross)} → {formatCurrency(row.after.monthlyGross)} · CTC{" "}
                        {formatCurrency(row.before.annualCtc)} → {formatCurrency(row.after.annualCtc)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        From {monthLabel(row.effectiveMonth)} · proposed by {row.proposedByName} · “{row.reason}”
                      </p>
                    </div>
                    {access.canApprove ? (
                      ownPay ? (
                        <Badge variant="secondary">Your own salary: another approver must review</Badge>
                      ) : mine ? (
                        <Badge variant="secondary">Needs another approver</Badge>
                      ) : (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => post({ action: "review", revisionId: row.id, decision: "approve" })}
                          >
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => setRejecting({ id: row.id, note: "" })}>
                            Reject
                          </Button>
                        </div>
                      )
                    ) : (
                      <Badge variant="warning">Awaiting approver</Badge>
                    )}
                  </div>
                  {rejecting?.id === row.id ? (
                    <form
                      className="mt-3 flex flex-wrap items-end gap-2"
                      onSubmit={async (event) => {
                        event.preventDefault();
                        const ok = await post({ action: "review", revisionId: row.id, decision: "reject", note: rejecting.note });
                        if (ok) setRejecting(null);
                      }}
                    >
                      <div className="min-w-48 flex-1">
                        <Label htmlFor="reject-note">Reason for rejecting</Label>
                        <Input
                          id="reject-note"
                          value={rejecting.note}
                          onChange={(event) => setRejecting({ id: row.id, note: event.target.value })}
                          className="mt-1.5"
                        />
                      </div>
                      <Button type="submit" size="sm" variant="danger" disabled={busy || !rejecting.note.trim()}>
                        Confirm reject
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(null)}>
                        Cancel
                      </Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <Modal
        open={Boolean(form && editingRow && result)}
        title={editingRow ? `Change salary · ${editingRow.employeeName}` : "Change salary"}
        description="Monthly amounts. Provident fund (12% of basic), gratuity and CTC are calculated for you. Another approver must review this change."
        onClose={() => setForm(null)}
        wide
      >
      {form && editingRow && result ? (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const ok = await post({
              action: "propose",
              employeeId: form.employeeId,
              basic: Number(form.basic),
              hra: Number(form.hra),
              specialAllowance: Number(form.specialAllowance),
              monthlyTds: Number(form.monthlyTds),
              monthlyPt: Number(form.monthlyPt),
              effectiveMonth: form.effectiveMonth,
              reason: form.reason,
            });
            if (ok) setForm(null);
          }}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Current net pay {formatCurrency(editingRow.monthlyNet)} · gross {formatCurrency(editingRow.monthlyGross)} · CTC{" "}
            {formatCurrency(editingRow.annualCtc)}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {numberField("basic", "Basic")}
            {numberField("hra", "HRA")}
            {numberField("specialAllowance", "Special allowance")}
            {numberField("monthlyTds", "TDS")}
            {numberField("monthlyPt", "Professional tax")}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
            <div>
              <Label htmlFor="sal-month">Effective from</Label>
              <Input
                id="sal-month"
                type="month"
                value={form.effectiveMonth}
                onChange={(event) => setForm({ ...form, effectiveMonth: event.target.value })}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="sal-reason">Reason for change</Label>
              <Input
                id="sal-reason"
                value={form.reason}
                onChange={(event) => setForm({ ...form, reason: event.target.value })}
                placeholder="e.g. Annual increment, promotion"
                className="mt-1.5"
              />
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">
            Gross {formatCurrency(result.gross)} · PF {formatCurrency(result.pf)} · <strong>Net {formatCurrency(result.net)}</strong> · Annual CTC{" "}
            {formatCurrency(result.ctc)}
          </p>
          {error ? (
            <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          ) : null}
          <div className="mt-4 flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Submitting…" : "Submit for approval"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setForm(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
      </Modal>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label htmlFor="sal-search">Search</Label>
              <Input
                id="sal-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name, code or department"
                className="mt-1.5 w-60"
              />
            </div>
            <div>
              <Label htmlFor="sal-filter">Show</Label>
              <select
                id="sal-filter"
                value={filter}
                onChange={(event) => setFilter(event.target.value as typeof filter)}
                className="mt-1.5 h-10 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">Everyone</option>
                <option value="needs">Needs verification</option>
                <option value="pending">Change awaiting review</option>
                <option value="verified">Verified</option>
              </select>
            </div>
          </div>
          {access.canApprove && summary.needsVerification > 0 ? (
            <Button size="sm" disabled={busy} onClick={() => post({ action: "verify_all" })}>
              <BadgeCheck className="h-4 w-4" aria-hidden /> Verify all ({summary.needsVerification})
            </Button>
          ) : null}
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Employee</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Annual CTC</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Monthly gross</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Monthly net</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => {
                const badge = STATE_BADGE[row.verification.state];
                const isYou = row.employeeId === data.youEmployeeId;
                return (
                  <tr key={row.employeeId}>
                    <td className="px-3 py-2">
                      <span className="block font-medium text-slate-900 dark:text-slate-100">
                        {row.employeeName}
                        {isYou ? <Badge variant="secondary" className="ml-2">You</Badge> : null}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {row.employeeCode} · {row.department}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-slate-800 dark:text-slate-200">{formatCurrency(row.annualCtc)}</td>
                    <td className="px-3 py-2 text-right text-slate-800 dark:text-slate-200">{formatCurrency(row.monthlyGross)}</td>
                    <td className="px-3 py-2 text-right font-medium text-slate-900 dark:text-slate-100">{formatCurrency(row.monthlyNet)}</td>
                    <td className="px-3 py-2">
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      {row.pendingRevisionId ? <Badge variant="warning" className="ml-1">Change pending</Badge> : null}
                      {row.verification.byName ? (
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                          by {row.verification.byName}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex justify-end gap-2">
                        {access.canPrepare ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || Boolean(row.pendingRevisionId) || isYou}
                            title={isYou ? "You cannot change your own salary. Another payroll colleague must do it." : undefined}
                            onClick={() => startEdit(row)}
                          >
                            Edit
                          </Button>
                        ) : null}
                        {access.canApprove && row.verification.state !== "verified" && !row.pendingRevisionId ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy || isYou}
                            title={isYou ? "You cannot verify your own salary. Another approver must do it." : undefined}
                            onClick={() => post({ action: "verify", employeeId: row.employeeId })}
                          >
                            Verify
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No employees match this view.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {decided.length ? (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
          <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Recent decisions</h3>
          <ul className="mt-3 space-y-2">
            {decided.map((row) => (
              <li key={row.id} className="text-sm text-slate-700 dark:text-slate-300">
                <Badge variant={row.status === "approved" ? "success" : "danger"}>{row.status}</Badge>{" "}
                <span className="font-medium">{row.employeeName}</span> · net {formatCurrency(row.before.monthlyNet)} →{" "}
                {formatCurrency(row.after.monthlyNet)} from {monthLabel(row.effectiveMonth)}
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  Proposed by {row.proposedByName}, reviewed by {row.reviewedByName}
                  {row.reviewNote ? ` · “${row.reviewNote}”` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5">
      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</dt>
      <dd
        className={
          warn
            ? "mt-1 text-lg font-semibold text-amber-700 dark:text-amber-300"
            : "mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100"
        }
      >
        {value}
      </dd>
    </div>
  );
}
