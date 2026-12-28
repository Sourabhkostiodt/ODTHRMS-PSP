"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PayrollRunPanel } from "@/components/payroll-run-panel";
import { SalarySetupPanel } from "@/components/salary-setup-panel";
import { PayslipSheet } from "@/components/payslip-sheet";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { WorkspacePage } from "@/components/workspace-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatCurrency } from "@/lib/utils";
import type { CompanyProfile, PayrollTotals, Payslip } from "@/lib/types";

type PayrollResponse = {
  data: Payslip[];
  latest: Payslip | null;
  totals: PayrollTotals | null;
  meta: { note: string; canSeeAll: boolean; canManageRuns: boolean; company: CompanyProfile };
};

export default function PayrollPage() {
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [totals, setTotals] = useState<PayrollTotals | null>(null);
  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [note, setNote] = useState("");
  const [canSeeAll, setCanSeeAll] = useState(false);
  const [canManageRuns, setCanManageRuns] = useState(false);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [view, setView] = useState<"mine" | "register" | "salary" | "payrun">("mine");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<PayrollResponse>("/api/payroll?scope=all");
      setPayslips(response.data);
      setTotals(response.totals);
      setCompany(response.meta.company);
      setNote(response.meta.note);
      setCanSeeAll(response.meta.canSeeAll);
      setCanManageRuns(response.meta.canManageRuns);
      setSelfId(response.latest?.employeeId ?? response.data[0]?.employeeId ?? null);
      setSelectedId(response.latest?.id ?? response.data[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load payroll.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const mySlips = useMemo(
    () => payslips.filter((slip) => slip.employeeId === selfId),
    [payslips, selfId],
  );

  const registerMonth = totals?.month ?? payslips[0]?.month ?? "";
  const registerLabel = totals?.payPeriod ?? "Current month";

  const register = useMemo(
    () =>
      payslips
        .filter((slip) => slip.month === registerMonth)
        .sort((a, b) => a.employeeName.localeCompare(b.employeeName)),
    [payslips, registerMonth],
  );

  const history = canSeeAll && view === "register" ? register : mySlips;
  const selected =
    payslips.find((slip) => slip.id === selectedId) ?? history[0] ?? null;

  return (
    <WorkspacePage
      title="Payslips"
      description="Itemised payslips with earnings, deductions, employer contributions, and year-to-date totals."
      hero={{
        variant: "payroll",
        badge: "Compensation",
        kicker: "Payslips",
        title: "Itemised pay, ready to download",
        description: "Earnings, deductions, employer contributions, and year-to-date totals.",
        stats: [
          { label: "Slips", value: payslips.length },
          {
            label: "Net",
            value: payslips[0] ? formatCurrency(payslips.find((slip) => slip.id === selectedId)?.netPay ?? payslips[0].netPay) : "—",
          },
          { label: "Month", value: registerLabel },
        ],
      }}
    >
      {canSeeAll || canManageRuns ? (
          <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Payroll sections">
            <Button
              size="sm"
              variant={view === "mine" ? "default" : "outline"}
              onClick={() => {
                setView("mine");
                const own = payslips.find((slip) => slip.employeeId === selfId);
                setSelectedId(own?.id ?? null);
              }}
            >
              My payslips
            </Button>
            {canSeeAll ? (
              <Button
                size="sm"
                variant={view === "register" ? "default" : "outline"}
                onClick={() => {
                  setView("register");
                  setSelectedId(register[0]?.id ?? null);
                }}
              >
                {registerLabel} register
              </Button>
            ) : null}
            {canManageRuns ? (
              <Button
                size="sm"
                variant={view === "salary" ? "default" : "outline"}
                onClick={() => setView("salary")}
              >
                Salary setup
              </Button>
            ) : null}
            {canManageRuns ? (
              <Button
                size="sm"
                variant={view === "payrun" ? "default" : "outline"}
                onClick={() => setView("payrun")}
              >
                Pay run &amp; ACH
              </Button>
            ) : null}
          </div>
      ) : null}
      {loading ? <LoadingState label="Loading payroll…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && view === "salary" && canManageRuns ? <SalarySetupPanel /> : null}
      {!loading && !error && view === "payrun" && canManageRuns ? <PayrollRunPanel /> : null}
      {!loading && !error && (view === "mine" || view === "register") && payslips.length === 0 ? (
        <EmptyState
          title="No payslips available"
          description="This profile does not have a processed pay cycle yet."
        />
      ) : null}

      {!loading && !error && (view === "mine" || view === "register") && company && selected ? (
        <>
          <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">{note}</p>
          {totals && view === "register" ? (
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Employees paid" value={String(totals.employees)} />
              <Stat label="Gross" value={formatCurrency(totals.gross)} />
              <Stat label="Deductions" value={formatCurrency(totals.deductions)} />
              <Stat label="Net payout" value={formatCurrency(totals.net)} />
            </div>
          ) : null}

          <div className="grid items-start gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
            <div className="no-print overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-soft">
              <div className="border-b border-slate-100 dark:border-slate-800 px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                {view === "register" ? registerLabel : "Pay history"}
              </div>
              <ul className="max-h-[720px] overflow-y-auto">
                {history.map((slip) => {
                  const active = slip.id === selected.id;
                  return (
                    <li key={slip.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(slip.id)}
                        className={
                          active
                            ? "flex w-full items-start justify-between gap-3 bg-orange-50 dark:bg-orange-950/70 px-4 py-3 text-left"
                            : "flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        }
                      >
                        <span>
                          <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                            {view === "register" ? slip.employeeName : slip.payPeriod}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                            {view === "register"
                              ? `${slip.department} · ${slip.paidDays} paid days`
                              : `${slip.paidDays} paid · ${slip.lopDays} LOP`}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrency(slip.netPay)}
                          </span>
                          {slip.lopDays > 0 ? (
                            <Badge className="mt-1" variant="warning">
                              LOP {slip.lopDays}
                            </Badge>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <div className="no-print mb-3 flex justify-end">
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  Print payslip
                </Button>
              </div>
              <PayslipSheet slip={selected} company={company} />
            </div>
          </div>
        </>
      ) : null}
    </WorkspacePage>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-soft">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}
