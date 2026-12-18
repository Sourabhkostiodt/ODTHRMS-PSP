"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Mail, MapPin, UsersRound } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { TEAM_MONTH, shiftTeamMonth } from "@/lib/team-demo";
import { cn, formatDate, fullName } from "@/lib/utils";

type TeamPerson = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarInitials: string;
  designation: string;
  department: string;
  location: string;
  workMode: string;
  status: string;
};

type DayMark =
  | "present"
  | "weekend"
  | "holiday"
  | "paid_leave"
  | "unpaid_leave"
  | "wfh"
  | "onduty"
  | "absent"
  | "half_day"
  | "late"
  | "not_in_yet";

type TodayBadge =
  | "leave"
  | "not_in_yet"
  | "late"
  | "on_time"
  | "wfh"
  | "onduty"
  | "absent"
  | "half_day"
  | "off";

type TeamRow = {
  employee: TeamPerson;
  cells: { date: string; mark: DayMark }[];
  today: DayMark;
  badge: TodayBadge;
  checkIn: string | null;
};

type TeamResponse = {
  data: {
    month: string;
    monthLabel: string;
    asOf: string;
    days: string[];
    canPrev: boolean;
    canNext: boolean;
    role: string;
    scope: { label: string; kind: string };
    viewerName: string;
    rows: TeamRow[];
    calendarRows?: TeamRow[];
    summary: {
      onLeaveToday: TeamPerson[];
      notInYet: TeamPerson[];
      onTime: number;
      late: number;
      wfhOrDuty: number;
      remoteClockIns: number;
      peers: number;
    };
    leaveByDay: { date: string; count: number }[];
  };
};

const markClass: Record<DayMark, string> = {
  present: "bg-slate-500/55 dark:bg-slate-600",
  weekend: "bg-amber-400",
  holiday: "bg-emerald-500",
  paid_leave: "bg-stone-500",
  unpaid_leave: "bg-stone-400",
  wfh: "bg-sky-400",
  onduty: "bg-fuchsia-500",
  absent: "bg-rose-500",
  half_day: "bg-orange-400",
  late: "bg-orange-400",
  not_in_yet: "bg-slate-500/70",
};

const badgeStyle: Record<TodayBadge, string> = {
  leave: "bg-emerald-500/20 text-emerald-700 ring-1 ring-emerald-400/40 dark:text-emerald-200",
  not_in_yet: "bg-sky-500/10 text-sky-700 ring-1 ring-sky-400/35 dark:text-sky-300",
  late: "bg-orange-500/20 text-orange-800 ring-1 ring-orange-400/40 dark:text-orange-200",
  on_time: "bg-emerald-500/15 text-emerald-800 ring-1 ring-emerald-400/30 dark:text-emerald-200",
  wfh: "bg-sky-500/20 text-sky-800 ring-1 ring-sky-400/40 dark:text-sky-200",
  onduty: "bg-fuchsia-500/20 text-fuchsia-800 ring-1 ring-fuchsia-400/40 dark:text-fuchsia-200",
  absent: "bg-rose-500/20 text-rose-800 ring-1 ring-rose-400/40 dark:text-rose-200",
  half_day: "bg-orange-500/20 text-orange-800 ring-1 ring-orange-400/40 dark:text-orange-200",
  off: "bg-slate-500/20 text-slate-700 ring-1 ring-slate-400/30 dark:text-slate-300",
};

const badgeLabel: Record<TodayBadge, string> = {
  leave: "Leave",
  not_in_yet: "Not in yet",
  late: "Late",
  on_time: "On time",
  wfh: "WFH",
  onduty: "On duty",
  absent: "Absent",
  half_day: "Half day",
  off: "Off",
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900";

export default function TeamPage() {
  const [month, setMonth] = useState(TEAM_MONTH);
  const [data, setData] = useState<TeamResponse["data"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextMonth: string, mode: "full" | "soft" = "full") => {
    if (mode === "full") setLoading(true);
    else setSwitching(true);
    setError(null);
    try {
      const response = await apiFetch<TeamResponse>(
        `/api/team?month=${encodeURIComponent(nextMonth)}`,
      );
      setData(response.data);
      setMonth(response.data.month);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load team.");
    } finally {
      setLoading(false);
      setSwitching(false);
    }
  }, []);

  useEffect(() => {
    void load(month, "full");
    // Initial load only — month changes go through changeMonth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  function changeMonth(delta: number) {
    if (!data) return;
    if (delta < 0 && !data.canPrev) return;
    if (delta > 0 && !data.canNext) return;
    const next = shiftTeamMonth(data.month, delta);
    void load(next, "soft");
  }

  if (loading && !data) return <LoadingState label="Loading my team…" />;
  if ((error && !data) || !data) {
    return <ErrorState message={error ?? "Could not load team."} onRetry={() => load(month, "full")} />;
  }

  const weekdays = data.days.map((date) =>
    new Intl.DateTimeFormat("en-IN", { weekday: "short" }).format(new Date(`${date}T12:00:00`)),
  );
  const calendarRows = data.calendarRows?.length ? data.calendarRows : data.rows;
  const notInPreview = data.summary.notInYet.slice(0, 5);
  const notInExtra = Math.max(0, data.summary.notInYet.length - notInPreview.length);
  const asOfLabel = formatDate(data.asOf);

  const monthControl = (
    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-8 w-8 rounded-full p-0"
        disabled={!data.canPrev || switching}
        onClick={() => changeMonth(-1)}
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="min-w-[6.5rem] px-2 text-center text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
        {data.monthLabel}
      </span>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-8 w-8 rounded-full p-0"
        disabled={!data.canNext || switching}
        onClick={() => changeMonth(1)}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <div className="animate-fade-in w-full space-y-4">
      <PageHeader
        eyebrow="My team"
        title="Team attendance"
        description={`Who is in, on leave, or not in yet for ${data.monthLabel}. Snapshot date ${asOfLabel}.`}
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "My team" },
        ]}
        action={monthControl}
      />

      <FeatureHero
        variant="team"
        badge="My team"
        badgeIcon={UsersRound}
        kicker={data.monthLabel}
        title="Who is in, on leave, or not yet"
        description={`Presence across your reporting line for ${data.monthLabel}.`}
        meta={monthControl}
        stats={[
          { label: "On leave", value: data.summary.onLeaveToday.length },
          { label: "Not in", value: data.summary.notInYet.length },
          { label: "People", value: calendarRows.length },
        ]}
      />

      <div className={cn("grid gap-3 xl:grid-cols-2", switching && "opacity-70")}>
        <section className={card}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Who is on leave · {asOfLabel}
          </h3>
          {data.summary.onLeaveToday.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Nobody is on leave on this date.
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-3">
              {data.summary.onLeaveToday.map((person) => (
                <PersonChip key={person.id} person={person} />
              ))}
            </ul>
          )}
        </section>
        <section className={card}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Not in yet · {asOfLabel}
          </h3>
          {data.summary.notInYet.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Everyone expected in has a status for this date.
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap items-center gap-3">
              {notInPreview.map((person) => (
                <PersonChip key={person.id} person={person} compact />
              ))}
              {notInExtra > 0 ? (
                <li className="text-sm font-medium text-sky-600 dark:text-sky-300">
                  +{notInExtra} more
                </li>
              ) : null}
            </ul>
          )}
        </section>
      </div>

      <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-4", switching && "opacity-70")}>
        <Stat label={`On time · ${asOfLabel}`} value={String(data.summary.onTime)} tone="sky" />
        <Stat label={`Late · ${asOfLabel}`} value={String(data.summary.late)} tone="rose" />
        <Stat label={`WFH / On duty · ${asOfLabel}`} value={String(data.summary.wfhOrDuty)} tone="emerald" />
        <Stat label={`Remote · ${asOfLabel}`} value={String(data.summary.remoteClockIns)} tone="amber" />
      </div>

      <section className={`${card} w-full ${switching ? "opacity-70" : ""}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Team Calendar</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Use the arrows to change month. Highlight ring marks {asOfLabel}.
            </p>
          </div>
          {monthControl}
        </div>

        {error ? (
          <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[960px] table-fixed border-separate border-spacing-y-1 text-left">
            <colgroup>
              <col className="w-[220px]" />
              {data.days.map((date) => (
                <col key={date} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-white px-2 py-2 text-xs font-medium text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  Team
                </th>
                {data.days.map((date, index) => {
                  const leaveCount = data.leaveByDay[index]?.count ?? 0;
                  return (
                    <th key={date} className="px-0.5 py-2 text-center">
                      <div className="text-[10px] uppercase text-slate-400 dark:text-slate-500">
                        {weekdays[index]?.slice(0, 2)}
                      </div>
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {Number(date.slice(8))}
                      </div>
                      {leaveCount > 0 ? (
                        <span
                          className={cn(
                            "mx-auto mt-1 block h-1.5 w-1.5 rounded-full",
                            leaveCount > 1 ? "bg-rose-500" : "bg-sky-500",
                          )}
                        />
                      ) : (
                        <span className="mx-auto mt-1 block h-1.5 w-1.5" />
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {calendarRows.map((row) => (
                <tr key={row.employee.id}>
                  <td className="sticky left-0 z-10 bg-white px-2 py-1 dark:bg-slate-900">
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar className="h-7 w-7 shrink-0">
                        <AvatarFallback className="text-[10px]">
                          {row.employee.avatarInitials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate text-sm text-slate-800 dark:text-slate-100">
                        {fullName(row.employee)}
                      </span>
                    </div>
                  </td>
                  {row.cells.map((cell) => (
                    <td key={cell.date} className="px-0.5 py-1">
                      <span
                        title={`${cell.date} · ${cell.mark.replace(/_/g, " ")}`}
                        className={cn(
                          "mx-auto block h-3.5 w-3.5 rounded-full sm:h-4 sm:w-4",
                          markClass[cell.mark],
                          cell.date === data.asOf && "ring-2 ring-orange-500/60",
                          cell.mark === "paid_leave" && "rounded-md",
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
          <Legend color="bg-sky-400" label="Work From Home" />
          <Legend color="bg-fuchsia-500" label="On Duty" />
          <Legend color="bg-orange-400" label="First / Second Half" />
          <Legend color="bg-stone-500" label="Leave / Unpaid Leave" />
          <Legend color="bg-rose-500" label="Absent" />
          <Legend color="bg-amber-400" label="Weekly Off" />
          <Legend color="bg-emerald-500" label="Holiday" />
          <Legend color="bg-sky-500" label="Someone on Leave" />
        </ul>
      </section>

      <section className={cn("w-full", switching && "opacity-70")}>
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Peers ({data.summary.peers}) · {data.monthLabel}
        </h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.rows.map((row) => (
            <article
              key={row.employee.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="h-11 w-11">
                    <AvatarFallback>{row.employee.avatarInitials}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {fullName(row.employee)}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {row.employee.designation}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]",
                    badgeStyle[row.badge],
                  )}
                >
                  {badgeLabel[row.badge]}
                </span>
              </div>
              <dl className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                  <span>
                    {row.employee.location} · {row.employee.department}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                  <span className="truncate">{row.employee.email}</span>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function PersonChip({
  person,
  compact = false,
}: {
  person: TeamPerson;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <li className="flex items-center gap-2" title={fullName(person)}>
        <Avatar className="h-8 w-8">
          <AvatarFallback className="text-[10px]">{person.avatarInitials}</AvatarFallback>
        </Avatar>
        <span className="hidden text-sm text-slate-800 dark:text-slate-100 sm:inline">
          {person.firstName}
        </span>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-2">
      <Avatar className="h-8 w-8">
        <AvatarFallback className="text-[10px]">{person.avatarInitials}</AvatarFallback>
      </Avatar>
      <span>
        <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
          {fullName(person)}
        </span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">Leave</span>
      </span>
    </li>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "sky" | "rose" | "emerald" | "amber";
}) {
  const bar =
    tone === "sky"
      ? "bg-sky-500"
      : tone === "rose"
        ? "bg-rose-500"
        : tone === "emerald"
          ? "bg-emerald-500"
          : "bg-amber-400";
  return (
    <div className={`${card} relative overflow-hidden pl-5`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${bar}`} />
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <li className="inline-flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
      {label}
    </li>
  );
}
