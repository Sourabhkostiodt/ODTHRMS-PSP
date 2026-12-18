"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  IndianRupee,
  Pencil,
  Plus,
  Users,
  X,
} from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import type {
  BillingCycle,
  BillingPlan,
  CompanyEmployeeRow,
  CompanyStats,
  CompanyUserRow,
} from "@/lib/companies";
import {
  billingCycleLabel,
  PLATFORM_BASE_INR,
  SEAT_PRICE_INR,
} from "@/lib/companies";
import { roleLabel } from "@/lib/roles";
import { formatCurrency, formatDate } from "@/lib/utils";

type Totals = {
  companies: number;
  employees: number;
  users: number;
  activeCompanies: number;
  monthlyRevenueInr: number;
  annualRevenueInr: number;
};

type CompanyDetail = {
  employees: CompanyEmployeeRow[];
  users: CompanyUserRow[];
};

type CompanyForm = {
  legalName: string;
  shortName: string;
  hubName: string;
  domain: string;
  location: string;
  gstNumber: string;
  billingCycle: BillingCycle;
  status: "active" | "trial" | "suspended";
};

const emptyForm = (): CompanyForm => ({
  legalName: "",
  shortName: "",
  hubName: "",
  domain: "",
  location: "",
  gstNumber: "",
  billingCycle: "monthly",
  status: "trial",
});

export default function CompaniesPage() {
  const [rows, setRows] = useState<CompanyStats[]>([]);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, CompanyDetail>>({});
  const [detailLoading, setDetailLoading] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [form, setForm] = useState<CompanyForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CompanyForm>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{ data: CompanyStats[]; meta: { totals: Totals } }>(
        "/api/companies",
      );
      setRows(response.data);
      setTotals(response.meta.totals);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load companies. Sign in as Super Admin.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function loadDetail(companyId: string) {
    if (details[companyId]) return;
    setDetailLoading(companyId);
    setDetailError(null);
    try {
      const response = await apiFetch<{
        employees: CompanyEmployeeRow[];
        users: CompanyUserRow[];
      }>(`/api/companies/${companyId}`);
      setDetails((prev) => ({
        ...prev,
        [companyId]: {
          employees: response.employees,
          users: response.users,
        },
      }));
    } catch (err) {
      setDetailError(
        err instanceof ApiRequestError ? err.message : "Could not load company people.",
      );
    } finally {
      setDetailLoading(null);
    }
  }

  async function toggleCompany(companyId: string) {
    if (expandedId === companyId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(companyId);
    await loadDetail(companyId);
  }

  function openEdit(company: CompanyStats) {
    setMessage(null);
    setError(null);
    setEditingId(company.id);
    setEditForm({
      legalName: company.legalName,
      shortName: company.shortName,
      hubName: company.hubName,
      domain: company.domain,
      location: company.location,
      gstNumber: company.gstNumber ?? "",
      billingCycle: company.billingCycle ?? "monthly",
      status: company.status,
    });
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await apiFetch<{
        data: CompanyStats[];
        meta: { totals: Totals };
        message: string;
      }>("/api/companies", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setRows(response.data);
      setTotals(response.meta.totals);
      setMessage(response.message);
      setForm(emptyForm());
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not add company.");
    } finally {
      setSaving(false);
    }
  }

  async function onSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editingId) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await apiFetch<{
        data: CompanyStats[];
        meta: { totals: Totals };
        message: string;
      }>(`/api/companies/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      });
      setRows(response.data);
      setTotals(response.meta.totals);
      setMessage(response.message);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not update company.");
    } finally {
      setSaving(false);
    }
  }

  const editingCompany = rows.find((row) => row.id === editingId) ?? null;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Platform"
        title="Companies"
        description="Edit tenant name, portal title, domain, GST, and billing cycle — plus employee roster and seat pricing."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Companies" },
        ]}
      />

      <FeatureHero
        variant="companies"
        badge="Tenants"
        badgeIcon={Building2}
        kicker="Platform"
        title="Manage every company portal"
        description="Portal branding, GST, billing cycle, seat pricing, and employee drill-down."
        stats={[
          { label: "Companies", value: totals?.companies ?? "…" },
          { label: "Employees", value: totals?.employees ?? "…" },
          { label: "Users", value: totals?.users ?? "…" },
        ]}
      />

      {totals ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <Stat label="Companies" value={String(totals.companies)} />
          <Stat label="Active" value={String(totals.activeCompanies)} />
          <Stat label="Employees" value={String(totals.employees)} />
          <Stat label="User logins" value={String(totals.users)} />
          <Stat label="Monthly revenue" value={formatCurrency(totals.monthlyRevenueInr)} />
          <Stat label="Annual revenue" value={formatCurrency(totals.annualRevenueInr)} />
        </div>
      ) : null}

      <p className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        Pricing: {formatCurrency(PLATFORM_BASE_INR)} platform fee + {formatCurrency(SEAT_PRICE_INR)}{" "}
        per employee / month. Billing cycle (monthly / quarterly / yearly) is set per company.
      </p>

      {message ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {message}
        </p>
      ) : null}
      {error && rows.length > 0 ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-orange-700 dark:text-orange-300" />
            <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              Add company
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Set legal name, portal title, domain, GST, and billing cycle for the new tenant.
          </p>
          <form className="mt-4 space-y-3" onSubmit={onCreate}>
            <CompanyFields form={form} onChange={setForm} />
            <Button type="submit" disabled={saving || !form.legalName.trim()}>
              {saving && !editingId ? "Saving…" : "Add company"}
            </Button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-orange-700 dark:text-orange-300" />
            <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              Tenant directory
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Edit company details, open the portal, or expand employees for each tenant.
          </p>

          {loading && rows.length === 0 ? <LoadingState label="Loading companies…" /> : null}
          {!loading && error && rows.length === 0 ? (
            <ErrorState message={error} onRetry={load} />
          ) : null}
          {!loading && !error && rows.length === 0 ? (
            <EmptyState title="No companies" description="Add the first tenant company." />
          ) : null}

          <div className="mt-4 space-y-3">
            {rows.map((company) => {
              const open = expandedId === company.id;
              const detail = details[company.id];
              return (
                <article
                  key={company.id}
                  className="rounded-xl border border-slate-100 p-4 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {company.legalName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Title: {company.hubName} · @{company.domain} · {company.location}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        GST: {company.gstNumber || "—"} · Billing:{" "}
                        {billingCycleLabel(company.billingCycle)}
                      </p>
                      {company.adminName ? (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Lead contact: {company.adminName}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          company.status === "active"
                            ? "success"
                            : company.status === "trial"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {company.status}
                      </Badge>
                      <Badge variant="secondary">{company.billing.planName}</Badge>
                    </div>
                  </div>

                  <PricingStrip billing={company.billing} />

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEdit(company)}
                    >
                      <Pencil className="mr-1.5 h-3.5 w-3.5" />
                      Edit details
                    </Button>
                    <button
                      type="button"
                      onClick={() => void toggleCompany(company.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-orange-700/30 bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-900 transition hover:bg-orange-100 dark:border-orange-400/30 dark:bg-orange-950/40 dark:text-orange-100 dark:hover:bg-orange-950/70"
                    >
                      <Users className="h-3.5 w-3.5" />
                      {company.employeeCount} employees
                      {open ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-xs dark:bg-slate-800/70">
                      <Users className="h-3.5 w-3.5 text-orange-700 dark:text-orange-300" />
                      {company.userCount} logins
                    </span>
                    <Link
                      href={`/login?company=${company.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-orange-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open portal
                    </Link>
                  </div>

                  {open ? (
                    <div className="mt-4 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                      {detailLoading === company.id ? (
                        <LoadingState label="Loading employees…" />
                      ) : null}
                      {detailError && !detail ? (
                        <ErrorState
                          message={detailError}
                          onRetry={() => void loadDetail(company.id)}
                        />
                      ) : null}
                      {detail ? (
                        <>
                          <div>
                            <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                              Employees ({detail.employees.length})
                            </h3>
                            {detail.employees.length === 0 ? (
                              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                                No employees under this company yet.
                              </p>
                            ) : (
                              <div className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
                                {detail.employees.map((person) => (
                                  <div
                                    key={person.id}
                                    className="rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div>
                                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                          {person.name}
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                          {person.employeeCode} · {person.email}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                          {person.designation} · {person.department} ·{" "}
                                          {person.location}
                                        </p>
                                      </div>
                                      <div className="text-right">
                                        <Badge
                                          variant={
                                            person.status === "active" ? "success" : "secondary"
                                          }
                                        >
                                          {person.status.replace(/_/g, " ")}
                                        </Badge>
                                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                          Joined {formatDate(person.joinDate)}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div>
                            <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                              User logins ({detail.users.length})
                            </h3>
                            {detail.users.length === 0 ? (
                              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No logins yet.</p>
                            ) : (
                              <div className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-1">
                                {detail.users.map((account) => (
                                  <div
                                    key={account.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60"
                                  >
                                    <div>
                                      <p className="font-medium text-slate-900 dark:text-slate-100">
                                        {account.name}
                                      </p>
                                      <p className="text-xs text-slate-500 dark:text-slate-400">{account.email}</p>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300">
                                      {account.roles.map((role) => roleLabel(role)).join(" · ")}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {editingId && editingCompany ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Close editor"
            onClick={() => setEditingId(null)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  Edit company
                </p>
                <h3 className="mt-1 text-lg font-medium text-slate-900 dark:text-slate-100">
                  {editingCompany.legalName}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Changes apply to portal branding and billing for this tenant.
                </p>
              </div>
              <Button type="button" size="icon" variant="outline" onClick={() => setEditingId(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form
              id="edit-company-form"
              className="flex-1 space-y-3 overflow-y-auto px-5 py-4"
              onSubmit={onSaveEdit}
            >
              <CompanyFields form={editForm} onChange={setEditForm} />
            </form>
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">
              <Button type="button" variant="outline" onClick={() => setEditingId(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="edit-company-form"
                disabled={saving || !editForm.legalName.trim()}
              >
                {saving ? "Saving…" : "Save company"}
              </Button>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function CompanyFields({
  form,
  onChange,
}: {
  form: CompanyForm;
  onChange: (next: CompanyForm) => void;
}) {
  return (
    <>
      <Field label="Legal company name">
        <Input
          value={form.legalName}
          onChange={(event) => onChange({ ...form, legalName: event.target.value })}
          placeholder="Acme Technologies Pvt. Ltd."
          required
        />
      </Field>
      <Field label="Short brand (sidebar label)">
        <Input
          value={form.shortName}
          onChange={(event) => onChange({ ...form, shortName: event.target.value })}
          placeholder="Acme"
        />
      </Field>
      <Field label="Company title / portal name">
        <Input
          value={form.hubName}
          onChange={(event) => onChange({ ...form, hubName: event.target.value })}
          placeholder="OrangeHRM"
        />
      </Field>
      <Field label="Email domain">
        <Input
          value={form.domain}
          onChange={(event) => onChange({ ...form, domain: event.target.value })}
          placeholder="acme.demo"
        />
      </Field>
      <Field label="HQ location">
        <Input
          value={form.location}
          onChange={(event) => onChange({ ...form, location: event.target.value })}
          placeholder="Mumbai"
        />
      </Field>
      <Field label="GST number">
        <Input
          value={form.gstNumber}
          onChange={(event) => onChange({ ...form, gstNumber: event.target.value })}
          placeholder="22AAAAA0000A1Z5"
        />
      </Field>
      <Field label="Billing cycle">
        <select
          value={form.billingCycle}
          onChange={(event) =>
            onChange({
              ...form,
              billingCycle: event.target.value as BillingCycle,
            })
          }
          className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
          <option value="yearly">Yearly</option>
        </select>
      </Field>
      <Field label="Status">
        <select
          value={form.status}
          onChange={(event) =>
            onChange({
              ...form,
              status: event.target.value as "active" | "trial" | "suspended",
            })
          }
          className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="trial">Trial</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </Field>
    </>
  );
}

function PricingStrip({ billing }: { billing: BillingPlan }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
        <IndianRupee className="h-3.5 w-3.5" />
        {formatCurrency(billing.cycleTotalInr)} / {billingCycleLabel(billing.billingCycle).toLowerCase()}
      </span>
      <span className="rounded-lg bg-slate-50 px-2.5 py-1 dark:bg-slate-800/70">
        {formatCurrency(billing.monthlyTotalInr)} / mo · {billing.billableSeats} seats
      </span>
      <span className="rounded-lg bg-slate-50 px-2.5 py-1 dark:bg-slate-800/70">
        {formatCurrency(billing.annualTotalInr)} / year
      </span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
