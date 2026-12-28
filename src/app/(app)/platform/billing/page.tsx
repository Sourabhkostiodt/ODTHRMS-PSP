"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { billingCycleLabel, type CompanyStats } from "@/lib/companies";
import { formatCurrency } from "@/lib/utils";

type Overview = {
  totals: {
    companies: number;
    activeCompanies: number;
    trialCompanies: number;
    employees: number;
    users: number;
    monthlyRevenueInr: number;
    annualRevenueInr: number;
  };
  companies: CompanyStats[];
  settings: { seatPriceInr: number; baseFeeInr: number; defaultBillingCycle: string };
};

export default function PlatformBillingPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<Overview>("/api/platform/overview");
      setData(response);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load billing.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Billing"
        description="Seat-based revenue by company, billing cycles, and plan tiers across the platform."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Billing" },
        ]}
      />

      <FeatureHero
        variant="billing"
        badge="Revenue"
        badgeIcon={Wallet}
        kicker="Seats"
        title="Seat pricing across tenants"
        description="Seat-based revenue by company, billing cycles, and plan tiers across the platform."
        stats={[
          { label: "Monthly", value: data ? formatCurrency(data.totals.monthlyRevenueInr) : "…" },
          { label: "Annual", value: data ? formatCurrency(data.totals.annualRevenueInr) : "…" },
          { label: "Companies", value: data?.totals.companies ?? "…" },
        ]}
      />

      {loading ? <LoadingState label="Loading billing…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}

      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Monthly revenue" value={formatCurrency(data.totals.monthlyRevenueInr)} />
            <Stat label="Annual revenue" value={formatCurrency(data.totals.annualRevenueInr)} />
            <Stat label="Billable seats" value={String(data.totals.employees)} />
            <Stat
              label="Catalog"
              value={`${formatCurrency(data.settings.baseFeeInr)} + ${formatCurrency(data.settings.seatPriceInr)}/seat`}
            />
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Tenant invoices (model)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cycle amount = base fee + seats × seat price, multiplied by months in the cycle.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 dark:border-slate-800">
                    <th className="px-4 py-2.5 font-medium">Company</th>
                    <th className="px-4 py-2.5 font-medium">Plan</th>
                    <th className="px-4 py-2.5 font-medium">Cycle</th>
                    <th className="px-4 py-2.5 font-medium">Seats</th>
                    <th className="px-4 py-2.5 font-medium">Cycle total</th>
                    <th className="px-4 py-2.5 font-medium">GST</th>
                  </tr>
                </thead>
                <tbody>
                  {data.companies.map((company) => (
                    <tr
                      key={company.id}
                      className="border-b border-slate-50 last:border-0 dark:border-slate-800/80"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {company.legalName}
                        </p>
                        <Link
                          href="/companies"
                          className="text-xs text-orange-700 dark:text-orange-300"
                        >
                          Open in Companies
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary">{company.billing.planName}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {billingCycleLabel(company.billingCycle)}
                      </td>
                      <td className="px-4 py-3">{company.employeeCount}</td>
                      <td className="px-4 py-3 font-medium">
                        {formatCurrency(company.billing.cycleTotalInr)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {company.gstNumber || "—"}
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}
