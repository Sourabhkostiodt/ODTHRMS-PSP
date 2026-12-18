"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, CreditCard, Shield, SlidersHorizontal, Sparkles } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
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
  serviceTotals: { id: string; label: string; enabledCompanies: number; totalCompanies: number }[];
  recentAudit: { id: string; action: string; target: string; detail: string; actor: string }[];
};

export function PlatformDashboard({ firstName }: { firstName: string }) {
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
      setError(err instanceof ApiRequestError ? err.message : "Failed to load platform home.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading platform overview…" />;
  if (error || !data) return <ErrorState message={error ?? "Could not load platform."} onRetry={load} />;

  return (
    <div className="space-y-4">
      <FeatureHero
        variant="dashboard"
        badge="Platform control"
        badgeIcon={Sparkles}
        kicker="Operator home"
        title={`Welcome, ${firstName}`}
        description="Manage tenants, seat billing, messaging services, audit, and system policy — not day-to-day leave or payroll for a single company."
        stats={[
          { label: "Companies", value: data.totals.companies, icon: Building2 },
          { label: "Seats", value: data.totals.employees, icon: CreditCard },
          { label: "Logins", value: data.totals.users, icon: Shield },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Companies" value={String(data.totals.companies)} hint={`${data.totals.activeCompanies} active · ${data.totals.trialCompanies} trial`} href="/companies" />
        <Metric label="Seats" value={String(data.totals.employees)} hint={`${data.totals.users} logins`} href="/companies" />
        <Metric label="Monthly revenue" value={formatCurrency(data.totals.monthlyRevenueInr)} hint="Seat + base fees" href="/platform/billing" />
        <Metric label="Annual revenue" value={formatCurrency(data.totals.annualRevenueInr)} hint="Projected" href="/platform/billing" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-orange-700 dark:text-orange-300" />
            <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Quick actions</h3>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Action href="/companies" icon={<Building2 className="h-4 w-4" />} label="Companies" hint="Edit tenants, GST, cycles" />
            <Action href="/users" icon={<Shield className="h-4 w-4" />} label="Users & roles" hint="Platform identity" />
            <Action href="/platform/services" icon={<Sparkles className="h-4 w-4" />} label="Services" hint="Email, SMS, notifications" />
            <Action href="/platform/billing" icon={<CreditCard className="h-4 w-4" />} label="Billing" hint="Seat revenue" />
            <Action href="/platform/audit" icon={<Shield className="h-4 w-4" />} label="Audit log" hint="Cross-tenant trail" />
            <Action href="/platform/settings" icon={<SlidersHorizontal className="h-4 w-4" />} label="System settings" hint="Pricing & maintenance" />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Service coverage</h3>
          <ul className="mt-3 space-y-2">
            {data.serviceTotals.slice(0, 6).map((service) => (
              <li key={service.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="text-slate-700 dark:text-slate-200">{service.label}</span>
                <Badge variant="secondary">
                  {service.enabledCompanies}/{service.totalCompanies} companies
                </Badge>
              </li>
            ))}
          </ul>
          <Button asChild size="sm" className="mt-4 w-full sm:w-auto">
            <Link href="/platform/services">
              Manage services
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Recent audit</h3>
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {data.recentAudit.map((event) => (
            <li key={event.id} className="py-2.5">
              <p className="text-sm text-slate-900 dark:text-slate-100">
                {event.action} · {event.target}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {event.detail} · {event.actor}
              </p>
            </li>
          ))}
        </ul>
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
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft transition hover:border-orange-400/50 dark:border-slate-800 dark:bg-slate-900"
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
    </Link>
  );
}

function Action({
  href,
  icon,
  label,
  hint,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-start gap-2 rounded-xl border border-slate-100 px-3 py-2.5 transition hover:border-orange-400/40 dark:border-slate-800"
    >
      <span className="mt-0.5 text-orange-700 dark:text-orange-300">{icon}</span>
      <span>
        <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">{label}</span>
        <span className="block text-[11px] text-slate-500 dark:text-slate-400">{hint}</span>
      </span>
    </Link>
  );
}
