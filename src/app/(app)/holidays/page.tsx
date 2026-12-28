"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  Gift,
  MapPin,
  PartyPopper,
  Sparkles,
} from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { asOfDate } from "@/lib/clock";
import { cn, formatDate } from "@/lib/utils";
import type { Holiday } from "@/lib/types";

function daysUntil(iso: string) {
  const start = new Date(`${asOfDate()}T12:00:00`);
  const end = new Date(`${iso}T12:00:00`);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
}

function holidayAccent(name: string) {
  const key = name.toLowerCase();
  if (key.includes("diwali") || key.includes("holi") || key.includes("dussehra")) {
    return "from-orange-500/12 via-amber-400/6 to-transparent";
  }
  if (key.includes("christmas") || key.includes("new year")) {
    return "from-emerald-500/12 via-teal-400/6 to-transparent";
  }
  if (key.includes("republic") || key.includes("independence") || key.includes("gandhi")) {
    return "from-sky-500/12 via-slate-400/5 to-transparent";
  }
  return "from-slate-400/10 via-slate-300/5 to-transparent";
}

export default function HolidaysPage() {
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    date: asOfDate(),
    name: "",
    type: "optional" as Holiday["type"],
    location: "All locations",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{ data: Holiday[]; meta?: { canManage?: boolean } }>("/api/holidays");
      setHolidays(response.data);
      setCanManage(Boolean(response.meta?.canManage));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load holidays.");
    } finally {
      setLoading(false);
    }
  }, []);

  async function addHoliday(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const response = await apiFetch<{ data: Holiday[]; message?: string }>("/api/holidays", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setHolidays(response.data);
      setForm((current) => ({ ...current, name: "" }));
      setNotice(response.message ?? "Holiday added.");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not add the holiday.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    for (const holiday of holidays) {
      const key = holiday.date.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(holiday);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [holidays]);

  const upcomingList = useMemo(
    () => holidays.filter((holiday) => holiday.date >= asOfDate()),
    [holidays],
  );
  const upcoming = upcomingList.length;
  const nextHoliday = upcomingList[0] ?? null;
  const nationalCount = holidays.filter((h) => h.type === "national").length;
  const optionalCount = holidays.filter((h) => h.type === "optional").length;

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        eyebrow="Leave"
        title="Holiday calendar"
        description={`${upcoming} holidays still ahead on the company calendar.`}
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Leave", href: "/leave" },
          { label: "Holidays" },
        ]}
      />

      {loading ? <LoadingState label="Loading holidays…" /> : null}
      {!loading && error && holidays.length === 0 ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && error && holidays.length > 0 ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100">
          {error}
        </p>
      ) : null}

      {!loading && holidays.length >= 0 && !(error && holidays.length === 0) ? (
        <>
          {notice ? (
            <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
              {notice}
            </p>
          ) : null}
          {canManage ? (
            <form
              onSubmit={(event) => void addHoliday(event)}
              className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900 md:grid-cols-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="holiday-date">Date</Label>
                <Input
                  id="holiday-date"
                  type="date"
                  value={form.date}
                  onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="holiday-name">Name</Label>
                <Input
                  id="holiday-name"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="holiday-type">Type</Label>
                <select
                  id="holiday-type"
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                  value={form.type}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, type: event.target.value as Holiday["type"] }))
                  }
                >
                  <option value="national">National</option>
                  <option value="regional">Regional</option>
                  <option value="optional">Optional</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="holiday-location">Location</Label>
                <Input
                  id="holiday-location"
                  value={form.location}
                  onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                />
              </div>
              <div className="md:col-span-4">
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving…" : "Add holiday"}
                </Button>
              </div>
            </form>
          ) : null}
          <FeatureHero
            variant="holidays"
            badge="Year planner"
            badgeIcon={PartyPopper}
            kicker="Next holiday"
            title={nextHoliday?.name ?? "No upcoming holidays"}
            description={
              nextHoliday
                ? `${daysUntil(nextHoliday.date)} days until the next break on the calendar.`
                : "The rest of this year is clear on the company calendar."
            }
            meta={
              nextHoliday ? (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-neutral-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 text-orange-600" />
                    {formatDate(nextHoliday.date)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-500" />
                    {nextHoliday.location}
                  </span>
                </p>
              ) : null
            }
            stats={[
              { label: "Ahead", value: upcoming, icon: Sparkles },
              { label: "National", value: nationalCount, icon: Gift },
              { label: "Optional", value: optionalCount, icon: CalendarRange },
            ]}
          />

          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {groups.map(([month, items], groupIndex) => {
              const monthDate = new Date(`${month}-01T12:00:00`);
              const monthLabel = new Intl.DateTimeFormat("en-IN", {
                month: "long",
                year: "numeric",
              }).format(monthDate);
              const shortMonth = new Intl.DateTimeFormat("en-IN", {
                month: "short",
              }).format(monthDate);

              return (
                <section
                  key={month}
                  className="holiday-card group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-soft transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_20px_44px_-28px_rgba(15,23,42,0.35)] dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/30"
                  style={{ animationDelay: `${120 + groupIndex * 70}ms` }}
                >
                  <div
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b opacity-90",
                      holidayAccent(items[0]?.name ?? ""),
                    )}
                  />

                  <div className="relative flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500 dark:text-orange-300">
                        {shortMonth}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {monthLabel}
                      </h3>
                    </div>
                    <div className="flex h-11 w-11 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition group-hover:scale-105 group-hover:border-orange-300 group-hover:bg-orange-50 group-hover:text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300">
                      <CalendarDays className="h-4 w-4" />
                      <span className="mt-0.5 text-[10px] font-semibold tabular-nums">
                        {items.length}
                      </span>
                    </div>
                  </div>

                  <ul className="relative mt-4 divide-y divide-slate-100 dark:divide-neutral-800">
                    {items.map((holiday, itemIndex) => {
                      const past = holiday.date < asOfDate();
                      const day = Number(holiday.date.slice(8, 10));
                      return (
                        <li
                          key={holiday.id}
                          className="holiday-row flex items-start justify-between gap-3 py-3"
                          style={{ animationDelay: `${220 + groupIndex * 70 + itemIndex * 45}ms` }}
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={cn(
                                "mt-0.5 flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg border text-[11px] font-semibold tabular-nums",
                                past
                                  ? "border-slate-200 bg-slate-50 text-slate-400 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-500"
                                  : "border-slate-200 bg-white text-slate-800 shadow-sm dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300",
                              )}
                            >
                              {day}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={
                                  past
                                    ? "truncate text-sm text-slate-500 dark:text-neutral-400"
                                    : "truncate text-sm font-medium text-slate-900 dark:text-slate-100"
                                }
                              >
                                {holiday.name}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-neutral-400">
                                {holiday.location}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                              {formatDate(holiday.date)}
                            </p>
                            <Badge
                              className="mt-1"
                              variant={
                                holiday.type === "optional"
                                  ? "warning"
                                  : holiday.type === "regional"
                                    ? "secondary"
                                    : "default"
                              }
                            >
                              {past ? "past" : holiday.type}
                            </Badge>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
