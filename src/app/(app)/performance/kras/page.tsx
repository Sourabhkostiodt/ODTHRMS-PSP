"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus, Target } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { Kra } from "@/lib/performance";

type Payload = {
  scope: string;
  scopes: { id: string; label: string }[];
  role: string;
  viewerName: string;
  data: Kra[];
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900";

const statusTone: Record<Kra["status"], "default" | "success" | "warning" | "danger"> = {
  not_started: "default",
  in_progress: "success",
  at_risk: "warning",
  completed: "success",
};

export default function KrasPage() {
  const [scope, setScope] = useState("me");
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", weight: "20" });

  const load = useCallback(async (nextScope = scope) => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<Payload>(`/api/performance?section=kras&scope=${nextScope}`);
      setData(response);
      setScope(response.scope);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load KRAs.");
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load("me");
  }, []);

  async function addKra(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "POST",
        body: JSON.stringify({
          action: "add_kra",
          title: form.title,
          description: form.description,
          weight: Number(form.weight),
        }),
      });
      setForm({ title: "", description: "", weight: "20" });
      setShowForm(false);
      setNotice("KRA added.");
      await load(scope);
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not add KRA.");
    } finally {
      setBusy(false);
    }
  }

  async function bumpProgress(id: string, progress: number) {
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "PATCH",
        body: JSON.stringify({ action: "update_kra", id, progress }),
      });
      await load(scope);
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update KRA.");
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <LoadingState label="Loading KRAs…" />;
  if (error && !data) return <ErrorState message={error} onRetry={() => load(scope)} />;
  if (!data) return null;

  const title = scope === "me" ? "My KRAs" : scope === "department" ? "Department KRAs" : "Company KRAs";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Align and track key responsibilities for {data.viewerName}.
          </p>
        </div>
        <Button onClick={() => setShowForm((value) => !value)} disabled={busy}>
          <Plus className="h-4 w-4" />
          Add KRA
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {data.scopes.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => void load(item.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em]",
              scope === item.id
                ? "border-orange-700 bg-orange-800 text-white dark:border-orange-500 dark:bg-orange-700"
                : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {notice ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {notice}
        </p>
      ) : null}

      {showForm ? (
        <form onSubmit={addKra} className={`${card} grid gap-3 md:grid-cols-2`}>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="kra-title">Title</Label>
            <Input
              id="kra-title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="e.g. Improve sprint predictability"
              required
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="kra-desc">Description</Label>
            <Input
              id="kra-desc"
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="What success looks like"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kra-weight">Weight %</Label>
            <Input
              id="kra-weight"
              type="number"
              min={5}
              max={100}
              value={form.weight}
              onChange={(event) => setForm((current) => ({ ...current, weight: event.target.value }))}
            />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={busy}>
              Save KRA
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {data.data.length === 0 ? (
        <div className={`${card} py-16 text-center`}>
          <Target className="mx-auto h-10 w-10 text-orange-700 dark:text-orange-300" />
          <h4 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            Welcome to Orange Star KRAs
          </h4>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            There are no KRAs available. Add KRAs to align and track progress.
          </p>
          <Button className="mt-5" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" />
            Add KRA
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {data.data.map((kra) => (
            <li key={kra.id} className={card}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {kra.title}
                    </h4>
                    <Badge variant={statusTone[kra.status]}>
                      {kra.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{kra.description}</p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {kra.ownerName} · {kra.department} · Weight {kra.weight}% · {kra.period}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    {kra.progress}%
                  </p>
                  <div className="mt-2 flex gap-1">
                    {[25, 50, 75, 100].map((value) => (
                      <Button
                        key={value}
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void bumpProgress(kra.id, value)}
                      >
                        {value}%
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    kra.status === "at_risk" ? "bg-amber-500" : "bg-orange-600",
                  )}
                  style={{ width: `${kra.progress}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
