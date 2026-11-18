"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatCurrency } from "@/lib/utils";
import type { Payslip } from "@/lib/types";

export default function PayrollPage() {
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [latest, setLatest] = useState<Payslip | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{
        data: Payslip[];
        latest: Payslip | null;
        meta: { note: string };
      }>("/api/payroll?scope=mine");
      setPayslips(response.data);
      setLatest(response.latest);
      setNote(response.meta.note);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load payroll.",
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
        title="Payroll summary"
        description="Read-only sample payslips for the signed-in employee profile."
      />

      {loading ? <LoadingState label="Loading payroll…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && payslips.length === 0 ? (
        <EmptyState
          title="No payslips available"
          description="This demo profile does not have payroll rows yet."
        />
      ) : null}

      {!loading && !error && latest ? (
        <>
          <p className="mb-4 text-sm text-slate-600">{note}</p>
          <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <section className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-soft md:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Latest payslip
                </h3>
                <Badge variant="success">{latest.status}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">{latest.payPeriod}</p>
              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Gross pay</dt>
                  <dd className="font-medium text-slate-900">
                    {formatCurrency(latest.grossPay, latest.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Deductions</dt>
                  <dd className="font-medium text-slate-900">
                    {formatCurrency(latest.deductions, latest.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <dt className="font-medium text-slate-800">Net pay</dt>
                  <dd className="text-xl font-semibold text-teal-900">
                    {formatCurrency(latest.netPay, latest.currency)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-soft md:p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Pay components
              </h3>
              <ul className="mt-4 space-y-3">
                {latest.components.map((component) => (
                  <li
                    key={`${component.label}-${component.type}`}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-700">
                      {component.label}
                      <span className="ml-2 text-xs uppercase tracking-[0.12em] text-slate-400">
                        {component.type}
                      </span>
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatCurrency(component.amount, latest.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="mt-8">
            <h3 className="mb-3 text-base font-semibold text-slate-900">
              History
            </h3>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 shadow-soft">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Period</th>
                    <th className="px-4 py-3 font-medium">Gross</th>
                    <th className="px-4 py-3 font-medium">Net</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payslips.map((item) => (
                    <tr
                      key={item.id}
                      className="border-t border-slate-100 hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3 text-slate-800">
                        {item.payPeriod}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatCurrency(item.grossPay, item.currency)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {formatCurrency(item.netPay, item.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            item.status === "processed" ? "success" : "warning"
                          }
                        >
                          {item.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}