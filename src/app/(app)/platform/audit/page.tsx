"use client";

import { useCallback, useEffect, useState } from "react";
import { ScrollText } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import type { AuditEvent } from "@/lib/platform";

export default function PlatformAuditPage() {
  const [rows, setRows] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{ data: AuditEvent[] }>("/api/platform/audit");
      setRows(response.data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load audit.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function exportCsv() {
    const header = ["When", "Actor", "Action", "Target", "Detail"];
    const lines = [
      header.join(","),
      ...rows.map((event) =>
        [event.at, event.actor, event.action, event.target, event.detail]
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "platform-audit.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Audit log"
        description="Cross-tenant trail of company edits, service toggles, role changes, and billing events."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Audit log" },
        ]}
      />

      <FeatureHero
        variant="audit"
        badge="Trail"
        badgeIcon={ScrollText}
        kicker="Cross-tenant"
        title="Every sensitive change, logged"
        description="Company edits, service toggles, role changes, and billing events in one trail."
        stats={[
          { label: "Events", value: loading ? "…" : rows.length },
          { label: "Scope", value: "All" },
          { label: "Export", value: rows.length ? "CSV" : "—" },
        ]}
      />

      {!loading && !error ? (
        <div className="flex justify-end">
          <Button type="button" variant="outline" disabled={rows.length === 0} onClick={exportCsv}>
            Export CSV
          </Button>
        </div>
      ) : null}

      {loading ? <LoadingState label="Loading audit…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}

      {!loading && !error ? (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((event) => (
              <li key={event.id} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {event.action} · {event.target}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{event.detail}</p>
                    <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">by {event.actor}</p>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {new Date(event.at).toLocaleString("en-IN")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
