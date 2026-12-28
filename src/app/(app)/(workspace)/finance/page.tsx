"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/states";
import { WorkspacePage } from "@/components/workspace-page";
import { Badge } from "@/components/ui/badge";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatCurrency, formatDate } from "@/lib/utils";

type FinanceResponse = {
  data: {
    employee: {
      id: string;
      name: string;
      designation: string;
      department: string;
      location: string;
      dateOfBirth: string;
      pan: string;
      uan: string;
      pfNumber: string;
      aadhaarMasked: string;
      bank: { name: string; accountMasked: string; ifsc: string };
      documents: { id: string; name: string; category: string }[];
      canViewPrivate: boolean;
      emergencyContact: { name: string; relation: string; phone: string };
    };
    payroll: {
      id: string;
      payPeriod: string;
      month: string;
      workingDays: number;
      paidDays: number;
      lopDays: number;
      netPay: number;
      grossPay: number;
      status: string;
      paymentDate: string;
      tds?: number | null;
    } | null;
    payHistory: {
      id: string;
      payPeriod: string;
      month: string;
      netPay: number;
      paymentDate: string;
      status: string;
    }[];
    statutory: {
      pf: { status: string; number: string | null; uan: string | null };
      esi: { status: "eligible" | "not_eligible"; wageLimit?: number };
      pt: { state: string; registeredLocation: string };
    };
    identity: {
      panVerified: boolean;
      pan: string;
      name: string;
      dateOfBirth: string;
      parentName: string;
    };
  };
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900";

export default function FinancePage() {
  const [data, setData] = useState<FinanceResponse["data"] | null>(null);
  const [tab, setTab] = useState<"summary" | "pay" | "tax">("summary");
  const [showPan, setShowPan] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<FinanceResponse>("/api/finance");
      setData(response.data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load finances.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading finances…" />;
  if (error || !data) {
    return <ErrorState message={error ?? "Could not load finances."} onRetry={load} />;
  }

  const panDisplay = showPan
    ? data.identity.pan
    : data.identity.pan && data.identity.pan !== "Restricted"
      ? `XXXXXX${data.identity.pan.slice(-4)}`
      : data.identity.pan;

  const cycleLabel = data.payroll
    ? `${data.payroll.month}-01`.replace(
        /^(\d{4})-(\d{2})-01$/,
        (_, year: string, month: string) => {
          const last = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
          const name = new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleString("en-IN", {
            month: "short",
            timeZone: "UTC",
          });
          return `01 ${name} – ${String(last).padStart(2, "0")} ${name}`;
        },
      )
    : "—";

  return (
    <WorkspacePage
      title="My finances"
      description="Payroll summary, bank details, statutory accounts, and identity documents."
      hero={{
        variant: "finance",
        badge: "Money desk",
        kicker: "Self service",
        title: "Pay, bank, and statutory details",
        description: "Payroll summary, bank details, statutory accounts, and identity documents.",
        stats: [
          { label: "Bank", value: data.employee.bank.name || "Missing" },
          { label: "PF", value: data.statutory.pf.status === "available" ? "On file" : "Missing" },
          { label: "Net pay", value: data.payroll ? formatCurrency(data.payroll.netPay) : "—" },
        ],
      }}
    >
      <div className="mb-5 inline-flex gap-1 rounded-xl border border-slate-200 bg-white/80 p-1 dark:border-slate-800 dark:bg-slate-900/80">
        {[
          { id: "summary" as const, label: "Summary" },
          { id: "pay" as const, label: "My pay" },
          { id: "tax" as const, label: "Manage tax" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={
              tab === item.id
                ? "rounded-lg bg-orange-800 px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white dark:bg-orange-700"
                : "rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "summary" ? (
        <div className="grid items-start gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            <section className={card}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Payroll summary
              </h3>
              {data.payroll ? (
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Item label="Last processed cycle" value={`${data.payroll.payPeriod} (${cycleLabel})`} />
                  <Item label="Working days" value={String(data.payroll.workingDays)} />
                  <Item label="Paid days" value={String(data.payroll.paidDays)} />
                  <Item label="Loss of pay" value={String(data.payroll.lopDays)} />
                  <Item label="Gross" value={formatCurrency(data.payroll.grossPay)} />
                  <Item label="Net pay" value={formatCurrency(data.payroll.netPay)} />
                </dl>
              ) : (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No payslip yet.</p>
              )}
              {data.payroll ? (
                <Link
                  href="/payroll"
                  className="mt-4 inline-flex text-sm font-medium text-orange-800 dark:text-orange-300"
                >
                  View payslip
                </Link>
              ) : null}
            </section>

            <section className={card}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Payment information
              </h3>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <Item label="Payment mode" value="Bank transfer" />
                <Item label="Bank name" value={data.employee.bank.name} />
                <Item label="Account number" value={data.employee.bank.accountMasked} />
                <Item label="IFSC code" value={data.employee.bank.ifsc} />
                <Item label="Name on account" value={data.employee.name} />
                <Item label="Branch / location" value={data.employee.location} />
              </dl>
            </section>

            <section className={card}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Statutory information
              </h3>
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    PF account information
                  </p>
                  {data.statutory.pf.status === "available" ? (
                    <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                      <Item label="PF number" value={data.statutory.pf.number ?? "—"} />
                      <Item label="UAN" value={data.statutory.pf.uan ?? "—"} />
                    </dl>
                  ) : (
                    <p className="mt-2 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                      PF details are not available.
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    ESI account information
                  </p>
                  <p className="mt-2 text-sm text-slate-800 dark:text-slate-100">
                    {data.statutory.esi.status === "eligible"
                      ? `ESI status · Eligible (gross up to ₹${data.statutory.esi.wageLimit ?? 21000})`
                      : "ESI status · Not eligible"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    PT details
                  </p>
                  <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Item label="State" value={data.statutory.pt.state} />
                    <Item label="Registered location" value={data.statutory.pt.registeredLocation} />
                  </dl>
                </div>
              </div>
            </section>
          </div>

          <section className={card}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                  PAN card
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                  Identity information
                </h3>
              </div>
              {data.identity.panVerified ? <Badge variant="success">Verified</Badge> : null}
            </div>

            <dl className="mt-4 space-y-3">
              <div>
                <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                  PAN number
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                  <span className="font-mono">{panDisplay}</span>
                  {data.employee.canViewPrivate ? (
                    <button
                      type="button"
                      aria-label={showPan ? "Hide PAN" : "Show PAN"}
                      onClick={() => setShowPan((open) => !open)}
                      className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      {showPan ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  ) : null}
                </dd>
              </div>
              <Item label="Name" value={data.identity.name} />
              <Item label="Date of birth" value={formatDate(data.identity.dateOfBirth)} />
              <Item label="Parent / emergency contact" value={data.identity.parentName} />
              <Item label="Aadhaar" value={data.employee.aadhaarMasked} />
            </dl>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              {data.employee.documents.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">No documents on file.</p>
              ) : (
                data.employee.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-3 text-sm dark:bg-slate-800/70"
                  >
                    <span>
                      <span className="block font-medium text-slate-900 dark:text-slate-100">
                        {doc.name}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {doc.category}
                      </span>
                    </span>
                    <Link
                      href="/documents"
                      className="text-xs font-medium text-orange-800 dark:text-orange-300"
                    >
                      View
                    </Link>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}

      {tab === "pay" ? (
        <section className={card}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">My pay</h3>
          {data.payroll ? (
            <>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Latest cycle {data.payroll.payPeriod}. Net {formatCurrency(data.payroll.netPay)} paid
                on {formatDate(data.payroll.paymentDate)}.
              </p>
              <Link
                href="/payroll"
                className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-orange-800 px-4 text-sm font-medium text-white dark:bg-orange-700"
              >
                Open full payslip
              </Link>
              {data.payHistory.length > 0 ? (
                <ul className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
                  {data.payHistory.map((slip) => (
                    <li key={slip.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <span>
                        <span className="block font-medium text-slate-900 dark:text-slate-100">
                          {slip.payPeriod}
                        </span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          Paid {formatDate(slip.paymentDate)} · {slip.status}
                        </span>
                      </span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {formatCurrency(slip.netPay)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No payslip available.</p>
          )}
        </section>
      ) : null}

      {tab === "tax" ? (
        <section className={card}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Manage tax</h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Tax declarations stay with payroll. PAN {panDisplay} is linked to this
            account. Professional tax is registered for {data.statutory.pt.state}.
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <Item label="Regime" value="New tax regime" />
            <Item
              label="TDS this cycle"
              value={data.payroll?.tds != null ? formatCurrency(data.payroll.tds) : "—"}
            />
          </dl>
        </section>
      ) : null}
    </WorkspacePage>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}
