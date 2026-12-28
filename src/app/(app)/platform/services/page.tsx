"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Mail, MessageSquare } from "lucide-react";
import { Plug } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import type { PlatformServiceDef, PlatformServiceId } from "@/lib/platform";
import { cn } from "@/lib/utils";

type CompanyRow = {
  companyId: string;
  legalName: string;
  shortName: string;
  status: string;
  services: Record<PlatformServiceId, boolean>;
};

export default function PlatformServicesPage() {
  const [services, setServices] = useState<PlatformServiceDef[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{
        services: PlatformServiceDef[];
        companies: CompanyRow[];
      }>("/api/platform/services");
      setServices(response.services);
      setCompanies(response.companies);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(companyId: string, serviceId: PlatformServiceId, enabled: boolean) {
    const key = `${companyId}:${serviceId}`;
    setBusyKey(key);
    setMessage(null);
    try {
      const response = await apiFetch<{
        companies: CompanyRow[];
        message: string;
      }>("/api/platform/services", {
        method: "POST",
        body: JSON.stringify({ companyId, serviceId, enabled }),
      });
      setCompanies(response.companies);
      setMessage(response.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not update service.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Services"
        description="Turn email, notifications, SMS, WhatsApp, SSO, and integrations on or off per company."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Services" },
        ]}
      />

      <FeatureHero
        variant="services"
        badge="Integrations"
        badgeIcon={Plug}
        kicker="Per company"
        title="Messaging, SSO, and sync toggles"
        description="Turn email, notifications, SMS, WhatsApp, SSO, and integrations on or off per company."
        stats={[
          { label: "Companies", value: companies.length },
          {
            label: "Email on",
            value: companies.filter((company) => company.services.email).length,
          },
          {
            label: "SSO on",
            value: companies.filter((company) => company.services.sso).length,
          },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Hint
          icon={<Mail className="h-4 w-4" />}
          title="Messaging"
          text="Email, in-app, SMS, WhatsApp, and push for each tenant."
        />
        <Hint
          icon={<Bell className="h-4 w-4" />}
          title="Company scoped"
          text="Company Admin never sees other tenants — you control what each can use."
        />
        <Hint
          icon={<MessageSquare className="h-4 w-4" />}
          title="Access & hooks"
          text="SSO and webhooks for enterprise rollouts without opening full HR nav."
        />
      </div>

      {message ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {message}
        </p>
      ) : null}

      {loading ? <LoadingState label="Loading services…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}

      {!loading && !error ? (
        <div className="space-y-4">
          {companies.map((company) => (
            <section
              key={company.companyId}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {company.legalName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{company.shortName}</p>
                </div>
                <Badge variant={company.status === "active" ? "success" : "warning"}>
                  {company.status}
                </Badge>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {services.map((service) => {
                  const on = Boolean(company.services[service.id]);
                  const key = `${company.companyId}:${service.id}`;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => void toggle(company.companyId, service.id, !on)}
                      className={cn(
                        "rounded-xl border px-3 py-2.5 text-left transition",
                        on
                          ? "border-orange-600/40 bg-orange-50 dark:border-orange-400/30 dark:bg-orange-950/40"
                          : "border-slate-200 dark:border-slate-700",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {service.label}
                        </p>
                        <span
                          className={cn(
                            "text-[10px] font-semibold uppercase tracking-wide",
                            on ? "text-orange-800 dark:text-orange-200" : "text-slate-400 dark:text-slate-500",
                          )}
                        >
                          {busyKey === key ? "…" : on ? "On" : "Off"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {service.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Hint({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2 text-orange-700 dark:text-orange-300">
        {icon}
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</p>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{text}</p>
    </div>
  );
}
