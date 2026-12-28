"use client";

import { useEffect, useState } from "react";
import { Database, DatabaseZap } from "lucide-react";
import { cn } from "@/lib/utils";

type Health = {
  status: "connected" | "unavailable" | "not_configured" | "local_mode";
  source: "supabase_postgres" | "sqlite" | "none";
  authConfigured?: boolean;
  counts?: {
    companies: string;
    employees: string;
    accounts: string;
    snapshot_collections: string;
  };
};

const STATUS_URL = "/api/health/database";

export function DatabaseStatus({ compact = false }: { readonly compact?: boolean }) {
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const response = await fetch(STATUS_URL, { cache: "no-store" });
        const result = (await response.json()) as Health;
        if (mounted) setHealth(result);
      } catch {
        if (mounted) setHealth({ status: "unavailable", source: "none" });
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), 30_000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  const connected = health?.status === "connected";
  const local = health?.status === "local_mode";
  let label = "Database unavailable";
  let detail = "The app could not reach its configured database.";
  if (connected) {
    label = "Supabase connected";
    detail = health?.counts
      ? `${health.counts.companies} companies · ${health.counts.employees} employees · ${health.counts.accounts} accounts · ${health.counts.snapshot_collections} saved collections`
      : "Supabase PostgreSQL connection is active.";
  } else if (local) {
    label = "Local SQLite";
    detail = "Local development storage is active; data is not connected to Supabase.";
  } else if (health?.status === "not_configured") {
    label = "Demo storage";
    detail = "Temporary demo storage is active. Changes reset when the server restarts.";
  }

  return (
    <div
      role="status"
      aria-live="polite"
      title={detail}
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-medium",
        connected
          ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-200",
      )}
    >
      {connected ? <DatabaseZap className="h-3.5 w-3.5 shrink-0" /> : <Database className="h-3.5 w-3.5 shrink-0" />}
      <span className={cn("truncate", compact && "sr-only")}>{label}</span>
      <span className="sr-only">. {detail}</span>
    </div>
  );
}
