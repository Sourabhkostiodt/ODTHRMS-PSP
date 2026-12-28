"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import type { BillingCycle } from "@/lib/companies";
import type { PlatformSettings } from "@/lib/platform";

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{ settings: PlatformSettings }>("/api/platform/settings");
      setSettings(response.settings);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await apiFetch<{ settings: PlatformSettings; message: string }>(
        "/api/platform/settings",
        { method: "POST", body: JSON.stringify(settings) },
      );
      setSettings(response.settings);
      setMessage(response.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="System settings"
        description="Global seat pricing, trial policy, maintenance mode, and support contact."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "System settings" },
        ]}
      />

      <FeatureHero
        variant="settings"
        badge="Globals"
        badgeIcon={SlidersHorizontal}
        kicker="Platform"
        title="Pricing, trials, and maintenance"
        description="Global seat pricing, trial policy, maintenance mode, and support contact."
        stats={[
          { label: "Seat price", value: settings ? settings.seatPriceInr : "…" },
          { label: "Trials", value: settings?.allowNewTrials ? "Open" : "Closed" },
          { label: "Maintenance", value: settings?.maintenanceMode ? "On" : "Off" },
        ]}
      />

      {loading ? <LoadingState label="Loading settings…" /> : null}
      {!loading && error && !settings ? <ErrorState message={error} onRetry={load} /> : null}

      {message ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {message}
        </p>
      ) : null}

      {settings ? (
        <form
          onSubmit={onSave}
          className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900"
        >
          <Field label="Seat price (INR / employee / month)">
            <Input
              type="number"
              min={0}
              value={settings.seatPriceInr}
              onChange={(event) =>
                setSettings({ ...settings, seatPriceInr: Number(event.target.value) || 0 })
              }
            />
          </Field>
          <Field label="Platform base fee (INR / month)">
            <Input
              type="number"
              min={0}
              value={settings.baseFeeInr}
              onChange={(event) =>
                setSettings({ ...settings, baseFeeInr: Number(event.target.value) || 0 })
              }
            />
          </Field>
          <Field label="Default billing cycle for new companies">
            <select
              value={settings.defaultBillingCycle}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  defaultBillingCycle: event.target.value as BillingCycle,
                })
              }
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </Field>
          <Field label="Support email">
            <Input
              type="email"
              value={settings.supportEmail}
              onChange={(event) =>
                setSettings({ ...settings, supportEmail: event.target.value })
              }
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={settings.allowNewTrials}
              onChange={(event) =>
                setSettings({ ...settings, allowNewTrials: event.target.checked })
              }
            />
            Allow new trial companies
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={settings.maintenanceMode}
              onChange={(event) =>
                setSettings({ ...settings, maintenanceMode: event.target.checked })
              }
            />
            Maintenance mode (block non–Super Admin logins later)
          </label>
          {error ? (
            <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p>
          ) : null}
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </form>
      ) : null}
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
