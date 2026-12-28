"use client";

import { useCallback, useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import type { DisplaySettings } from "@/lib/display-settings";

type SettingsMeta = {
  fields: { key: keyof DisplaySettings; label: string; help: string }[];
  canConfigure: boolean;
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<DisplaySettings | null>(null);
  const [meta, setMeta] = useState<SettingsMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{ data: DisplaySettings; meta: SettingsMeta }>(
        "/api/settings",
      );
      setSettings(response.data);
      setMeta(response.meta);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!settings) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await apiFetch<{ data: DisplaySettings; message: string }>(
        "/api/settings",
        {
          method: "PATCH",
          body: JSON.stringify(settings),
        },
      );
      setSettings(response.data);
      setMessage(response.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  function toggle(key: keyof DisplaySettings) {
    setSettings((current) => (current ? { ...current, [key]: !current[key] } : current));
  }

  if (loading && !settings) return <LoadingState label="Loading settings…" />;
  if (!loading && error && !settings) return <ErrorState message={error} onRetry={load} />;
  if (!settings) return null;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Configure which profile and header details appear for every role in OrangeHRM."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Settings" },
        ]}
      />

      <FeatureHero
        variant="settings"
        badge="Preferences"
        badgeIcon={Settings2}
        kicker="Display"
        title="Control what every role sees"
        description="Profile menu, header chips, and role labels for OrangeHRM."
        stats={[
          {
            label: "Enabled",
            value: Object.values(settings).filter(Boolean).length,
          },
          { label: "Fields", value: meta?.fields.length ?? 0 },
          { label: "Edit", value: meta?.canConfigure ? "On" : "View" },
        ]}
      />

      {message ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-orange-700 dark:text-orange-300" />
          <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Display for all roles
          </h2>
        </div>
        <p className="mt-2 text-sm font-light text-slate-600 dark:text-slate-400">
          These toggles control the top-right profile menu, header chips, and role labels for every
          signed-in user. Super Admin (or Administration configure) can save changes.
        </p>

        <ul className="mt-5 space-y-3">
          {(meta?.fields ?? []).map((field) => (
            <li
              key={field.key}
              className="flex items-start justify-between gap-4 rounded-xl border border-slate-100 px-3 py-3 dark:border-slate-800"
            >
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {field.label}
                </p>
                <p className="mt-0.5 text-xs font-light text-slate-500 dark:text-slate-400">
                  {field.help}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings[field.key]}
                disabled={!meta?.canConfigure || saving}
                onClick={() => toggle(field.key)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                  settings[field.key] ? "bg-orange-600" : "bg-slate-300 dark:bg-slate-700"
                } disabled:opacity-50`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                    settings[field.key] ? "left-5" : "left-0.5"
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => void save()} disabled={!meta?.canConfigure || saving}>
            {saving ? "Saving…" : "Save for all roles"}
          </Button>
          {!meta?.canConfigure ? (
            <p className="self-center text-xs text-slate-500 dark:text-slate-400">
              View only — ask Super Admin to change these.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
