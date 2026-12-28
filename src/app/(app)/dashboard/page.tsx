"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Award,
  Cake,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock3,
  HandMetal,
  Heart,
  Inbox,
  Laptop,
  MessageCircle,
  Network,
  Palmtree,
  Plus,
  Sparkles,
  UserPlus,
  Wallet,
} from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { PlatformDashboard } from "@/components/platform-dashboard";
import { ErrorState, LoadingState } from "@/components/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { kindLabel, type Praise } from "@/lib/praise";
import {
  canSeeMyTeam,
  canSeeOrgChart,
  canSeePeoplesDirectory,
  isPlatformSuperAdminOnly,
  roleIdsOf,
} from "@/lib/permissions/engine";
import { roleBlurb, roleLabel, isAdminRole } from "@/lib/roles";
import { asOfDate, shortMonthLabel } from "@/lib/clock";
import { cn, formatCurrency, formatDate, fullName } from "@/lib/utils";
import type {
  AttendanceSummary,
  AuthUser,
  EmployeeRecord,
  Holiday,
  LeaveRequest,
  PayrollTotals,
  Payslip,
} from "@/lib/types";


type BoardNote = {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
};

type PraisePeer = {
  id: string;
  name: string;
  department: string;
  designation: string;
};

type OverviewResponse = {
  employees: EmployeeRecord[];
  leave: { requests: LeaveRequest[]; pendingForMe?: LeaveRequest[] };
  attendance: AttendanceSummary;
  payroll: { latest: Payslip | null; totals: PayrollTotals | null };
  holidays: Holiday[];
  notes: BoardNote[];
  praises: Praise[];
  praisePeers: PraisePeer[];
  praiseDepartment: string | null;
  me: AuthUser;
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900";

export default function DashboardPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState("all");
  const [holidayIndex, setHolidayIndex] = useState(0);
  const [celebrate, setCelebrate] = useState<"birthdays" | "anniversaries" | "joiners">("birthdays");
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [composing, setComposing] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [feedMode, setFeedMode] = useState<"post" | "praise">("praise");
  const [praiseScope, setPraiseScope] = useState<"organization" | "department">("organization");
  const [praiseForm, setPraiseForm] = useState({
    toId: "",
    body: "",
    kind: "high_five" as "high_five" | "on_spot",
    tag: "",
  });
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [praiseBusy, setPraiseBusy] = useState(false);
  const [praiseError, setPraiseError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, leave, attendance, payroll, holidays, board, praise] = await Promise.all([
        apiFetch<{ user: AuthUser }>("/api/auth/me"),
        apiFetch<{ requests: LeaveRequest[]; pendingForMe?: LeaveRequest[] }>(
          "/api/leave?scope=all",
        ),
        apiFetch<{ data: AttendanceSummary }>("/api/attendance"),
        apiFetch<{ latest: Payslip | null; totals: PayrollTotals | null }>("/api/payroll?scope=mine"),
        apiFetch<{ data: Holiday[] }>("/api/holidays"),
        apiFetch<{ data: BoardNote[] }>("/api/board"),
        apiFetch<{
          data: Praise[];
          peers: PraisePeer[];
          department: string | null;
          viewerId: string;
        }>(`/api/praise?scope=${praiseScope}`),
      ]);

      const ids = roleIdsOf(me.user);
      let employeesData: EmployeeRecord[] = [];
      if (canSeePeoplesDirectory(ids) || canSeeMyTeam(ids)) {
        try {
          const employees = await apiFetch<{ data: EmployeeRecord[] }>("/api/employees");
          employeesData = employees.data;
        } catch {
          employeesData = [];
        }
      }

      setData({
        me: me.user,
        employees: employeesData,
        leave,
        attendance: attendance.data,
        payroll,
        holidays: holidays.data,
        notes: board.data,
        praises: praise.data,
        praisePeers: praise.peers,
        praiseDepartment: praise.department,
      });
      setPraiseForm((current) =>
        current.toId
          ? current
          : { ...current, toId: praise.peers[0]?.id ?? "" },
      );
      if (!isAdminRole(me.user.role, me.user.roles)) {
        const self = employeesData.find((person) => person.id === me.user.employeeId);
        if (self?.department) setScope(self.department);
      }
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load home.");
    } finally {
      setLoading(false);
    }
  }, [praiseScope]);

  useEffect(() => {
    void load();
  }, [load]);

  const view = useMemo(() => (data ? buildView(data, scope) : null), [data, scope]);

  async function postNote(event: FormEvent) {
    event.preventDefault();
    setPosting(true);
    setPostError(null);
    try {
      const response = await apiFetch<{ data: BoardNote[] }>("/api/board", {
        method: "POST",
        body: JSON.stringify({ body: draft }),
      });
      setData((current) => (current ? { ...current, notes: response.data } : current));
      setDraft("");
      setComposing(false);
    } catch (err) {
      setPostError(err instanceof ApiRequestError ? err.message : "Could not post that.");
    } finally {
      setPosting(false);
    }
  }

  async function postPraise(event: FormEvent) {
    event.preventDefault();
    setPraiseBusy(true);
    setPraiseError(null);
    try {
      const response = await apiFetch<{
        data: Praise[];
        peers: PraisePeer[];
        department: string | null;
        message?: string;
      }>("/api/praise", {
        method: "POST",
        body: JSON.stringify({
          action: "create",
          feedScope: praiseScope,
          scope: praiseScope,
          ...praiseForm,
        }),
      });
      setData((current) =>
        current
          ? {
              ...current,
              praises: response.data,
              praisePeers: response.peers,
              praiseDepartment: response.department,
            }
          : current,
      );
      setPraiseForm((current) => ({ ...current, body: "", tag: "" }));
    } catch (err) {
      setPraiseError(err instanceof ApiRequestError ? err.message : "Could not post praise.");
    } finally {
      setPraiseBusy(false);
    }
  }

  async function likePraise(id: string) {
    setPraiseBusy(true);
    try {
      const response = await apiFetch<{ data: Praise[] }>("/api/praise", {
        method: "POST",
        body: JSON.stringify({ action: "like", id, feedScope: praiseScope }),
      });
      setData((current) => (current ? { ...current, praises: response.data } : current));
    } catch (err) {
      setPraiseError(err instanceof ApiRequestError ? err.message : "Could not react.");
    } finally {
      setPraiseBusy(false);
    }
  }

  async function commentPraise(id: string) {
    setPraiseBusy(true);
    setPraiseError(null);
    try {
      const response = await apiFetch<{ data: Praise[] }>("/api/praise", {
        method: "POST",
        body: JSON.stringify({
          action: "comment",
          id,
          body: commentDrafts[id] ?? "",
          feedScope: praiseScope,
        }),
      });
      setData((current) => (current ? { ...current, praises: response.data } : current));
      setCommentDrafts((current) => ({ ...current, [id]: "" }));
      setOpenComments((current) => ({ ...current, [id]: true }));
    } catch (err) {
      setPraiseError(err instanceof ApiRequestError ? err.message : "Could not comment.");
    } finally {
      setPraiseBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading home…" />;
  if (error || !data || !view) {
    return <ErrorState message={error ?? "Could not load home."} onRetry={load} />;
  }

  const holiday = view.upcoming[holidayIndex] ?? view.upcoming[0];
  const departments = [...new Set(data.employees.map((person) => person.department))].sort();
  const roleIds = roleIdsOf(data.me);
  const showPeoples = canSeePeoplesDirectory(roleIds);
  const showTeam = canSeeMyTeam(roleIds);
  const showOrg = canSeeOrgChart(roleIds);
  const isEmployeeOnly = data.me.role === "employee" && !showTeam && !showPeoples;
  const isPlatformAdmin = isPlatformSuperAdminOnly(roleIds);

  if (isPlatformAdmin) {
    return (
      <div className="animate-fade-in space-y-4">
        <PageHeader
          eyebrow="Platform"
          title="Dashboard"
          description="Tenant health, seat revenue, messaging services, and system controls."
          breadcrumbs={[{ label: "Home" }, { label: "Dashboard" }]}
          className="mb-1"
        />
        <PlatformDashboard firstName={data.me.name.split(" ")[0] ?? "Admin"} />
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-4">
      <PageHeader
        eyebrow="Home"
        title="Dashboard"
        description="Your day at a glance — inbox, attendance, pay, team pulse, and quick actions for your role."
        breadcrumbs={[{ label: "Home" }, { label: "Dashboard" }]}
        className="mb-1"
      />
      <FeatureHero
        variant="dashboard"
        badge={view.todayLabel}
        badgeIcon={Sparkles}
        kicker={roleLabel(data.me.role)}
        title={`Welcome, ${data.me.name.split(" ")[0]}`}
        description={
          view.me
            ? `${view.me.designation} · ${view.me.department} · ${view.me.location}. ${roleBlurb(data.me.role)}`
            : roleBlurb(data.me.role)
        }
        meta={<p className="text-sm text-slate-500 dark:text-neutral-400">{view.timeToday}</p>}
        stats={[
          { label: "Inbox", value: view.inbox.length, icon: Inbox },
          { label: "Present", value: data.attendance.presentDays, icon: Clock3 },
          {
            label: "Net pay",
            value: data.payroll.latest ? formatCurrency(data.payroll.latest.netPay) : "—",
            icon: Wallet,
          },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {showPeoples ? (
          <Metric label="Peoples" value={String(data.employees.length)} hint="Company directory" href="/employees" />
        ) : showTeam ? (
          <Metric
            label="My team"
            value={String(data.employees.length)}
            hint="Reports calendar"
            href="/team"
          />
        ) : (
          <Metric label="My profile" value={data.me.name.split(" ")[0]} hint="Self service" href="/profile" />
        )}
        <Metric
          label={isEmployeeOnly ? "My leave" : "Needs you"}
          value={String(view.inbox.length)}
          hint={isEmployeeOnly ? "Pending requests" : "Leave waiting on you"}
          href={data.leave.pendingForMe?.length ? "/leave?tab=approve" : "/leave?tab=mine"}
        />
        <Metric
          label={`Your ${shortMonthLabel().split(" ")[0]}`}
          value={String(data.attendance.presentDays)}
          hint={`${data.attendance.leaveDays} leave · ${data.attendance.lateDays} late`}
          href="/attendance"
        />
        <Metric
          label="Latest net pay"
          value={data.payroll.latest ? formatCurrency(data.payroll.latest.netPay) : "—"}
          hint={data.payroll.latest?.payPeriod ?? "No payslip yet"}
          href={isEmployeeOnly || showTeam ? "/finance" : "/payroll"}
        />
      </div>

      {isAdminRole(data.me.role, data.me.roles) ? (
        <div className="flex flex-wrap gap-2">
          <ScopeButton active={scope === "all"} onClick={() => setScope("all")}>
            Company
          </ScopeButton>
          {departments.map((name) => (
            <ScopeButton key={name} active={scope === name} onClick={() => setScope(name)}>
              {name}
            </ScopeButton>
          ))}
        </div>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <SectionTitle>Today</SectionTitle>
          <section className={card}>
            <CardTitle icon={<Inbox className="h-4 w-4" />} title="Inbox" href={data.leave.pendingForMe?.length ? "/leave?tab=approve" : "/leave?tab=mine"} action="Open leave" />
            {view.inbox.length === 0 ? (
              <EmptyLine title="You're caught up" detail="No leave is waiting on you." />
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {view.inbox.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{item.employeeName}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.type} leave · {item.days} day{item.days === 1 ? "" : "s"} · {formatDate(item.from)}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{item.hint}</p>
                    </div>
                    <Badge variant="warning">Pending</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card}>
            <CardTitle icon={<CalendarRange className="h-4 w-4" />} title="Holidays" href="/holidays" action="View all" />
            {holiday ? (
              <div className="mt-3 overflow-hidden rounded-xl bg-[linear-gradient(135deg,#7c2d12,#0f766e)] px-4 py-4 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge className="border-white/20 bg-white/15 text-white">{holidayLabel(holiday.type)}</Badge>
                    <p className="mt-3 text-lg font-semibold">{holiday.name}</p>
                    <p className="mt-1 text-sm text-orange-50">
                      {formatDate(holiday.date)} · {holiday.location}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <IconButton
                      label="Previous holiday"
                      onClick={() =>
                        setHolidayIndex((index) => (index === 0 ? view.upcoming.length - 1 : index - 1))
                      }
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label="Next holiday"
                      onClick={() => setHolidayIndex((index) => (index + 1) % view.upcoming.length)}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </IconButton>
                  </div>
                </div>
              </div>
            ) : (
              <EmptyLine title="No upcoming holidays" detail="The rest of the year is clear on this calendar." />
            )}
          </section>

          <section className={card}>
            <CardTitle icon={<Palmtree className="h-4 w-4" />} title="On leave today" href="/leave" action="Leave" />
            <PeopleRow
              people={view.onLeave}
              empty="Everyone in this view is in today."
            />
          </section>

          <section className={card}>
            <CardTitle
              icon={<Laptop className="h-4 w-4" />}
              title="Working remotely"
              href={showPeoples ? "/employees" : showTeam ? "/team" : "/attendance"}
              action={showPeoples ? "Directory" : showTeam ? "My team" : "Attendance"}
            />
            {view.remote.length === 0 ? (
              <EmptyLine title="Everyone is at the office" detail="No one in this view is marked remote today." />
            ) : (
              <PeopleRow people={view.remote} empty="" />
            )}
          </section>
        </div>

        <div className="space-y-4">
          <SectionTitle>Your workspace</SectionTitle>
          <section className={card}>
            <div className="grid gap-2 sm:grid-cols-2">
              <ActionLink href="/leave?tab=apply" icon={<Palmtree className="h-4 w-4" />} label="Apply leave" />
              <ActionLink href="/payroll" icon={<Wallet className="h-4 w-4" />} label="Payslip" />
              <ActionLink href="/attendance" icon={<Clock3 className="h-4 w-4" />} label="Attendance" />
              {showOrg ? (
                <ActionLink href="/org" icon={<Network className="h-4 w-4" />} label="Org chart" />
              ) : showTeam ? (
                <ActionLink href="/team" icon={<Network className="h-4 w-4" />} label="My team" />
              ) : (
                <ActionLink href="/profile" icon={<Network className="h-4 w-4" />} label="My profile" />
              )}
            </div>
          </section>

          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setFeedMode("post")}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em]",
                    feedMode === "post"
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                      : "text-slate-500 dark:text-slate-400",
                  )}
                >
                  Post
                </button>
                <button
                  type="button"
                  onClick={() => setFeedMode("praise")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em]",
                    feedMode === "praise"
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                      : "text-slate-500 dark:text-slate-400",
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Praise
                </button>
              </div>
              {feedMode === "post" ? (
                <Button size="icon" variant="outline" aria-label="Write an announcement" onClick={() => setComposing((open) => !open)}>
                  <Plus className="h-4 w-4" />
                </Button>
              ) : null}
            </div>

            {feedMode === "post" ? (
              <>
                {composing ? (
                  <form onSubmit={postNote} className="mt-3 space-y-2">
                    <textarea
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={3}
                      maxLength={280}
                      placeholder="Share something the team should know"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-orange-700/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    {postError ? <p className="text-xs text-rose-600 dark:text-rose-300">{postError}</p> : null}
                    <Button type="submit" size="sm" disabled={posting}>
                      {posting ? "Posting…" : "Post"}
                    </Button>
                  </form>
                ) : null}
                {data.notes.length === 0 ? (
                  <EmptyLine title="No announcements" detail="Post a note for the company." />
                ) : (
                  <ul className="mt-3 space-y-3">
                    {data.notes.map((note) => (
                      <li key={note.id} className="rounded-xl bg-slate-50 px-3 py-3 dark:bg-slate-800/70">
                        <p className="text-sm text-slate-800 dark:text-slate-100">{note.body}</p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {note.authorName} · {formatDate(note.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <div className="mt-3 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <ScopeButton
                    active={praiseScope === "organization"}
                    onClick={() => setPraiseScope("organization")}
                  >
                    Organization
                  </ScopeButton>
                  <ScopeButton
                    active={praiseScope === "department"}
                    onClick={() => setPraiseScope("department")}
                  >
                    {data.praiseDepartment ?? "Department"}
                  </ScopeButton>
                </div>

                <form onSubmit={postPraise} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                      value={praiseForm.toId}
                      onChange={(event) =>
                        setPraiseForm((current) => ({ ...current, toId: event.target.value }))
                      }
                      required
                    >
                      {data.praisePeers.map((peer) => (
                        <option key={peer.id} value={peer.id}>
                          {peer.name} · {peer.department}
                        </option>
                      ))}
                    </select>
                    <select
                      className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                      value={praiseForm.kind}
                      onChange={(event) =>
                        setPraiseForm((current) => ({
                          ...current,
                          kind: event.target.value as "high_five" | "on_spot",
                        }))
                      }
                    >
                      <option value="high_five">High Five</option>
                      <option value="on_spot">On-Spot Recognition</option>
                    </select>
                  </div>
                  <textarea
                    value={praiseForm.body}
                    onChange={(event) =>
                      setPraiseForm((current) => ({ ...current, body: event.target.value }))
                    }
                    rows={3}
                    maxLength={500}
                    placeholder="Write your praise and mention why they stood out…"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-orange-700/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    required
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={praiseForm.tag}
                      onChange={(event) =>
                        setPraiseForm((current) => ({ ...current, tag: event.target.value }))
                      }
                      placeholder="Tag · e.g. Platform"
                      className="h-9 min-w-[140px] flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                    <Button type="submit" size="sm" disabled={praiseBusy}>
                      {praiseBusy ? "Sending…" : "Give praise"}
                    </Button>
                  </div>
                  {praiseError ? (
                    <p className="text-xs text-rose-600 dark:text-rose-300">{praiseError}</p>
                  ) : null}
                </form>

                {data.praises.length === 0 ? (
                  <EmptyLine
                    title="No praise yet"
                    detail="Be the first to recognise a teammate in this feed."
                  />
                ) : (
                  <ul className="space-y-3">
                    {data.praises.map((item) => {
                      const liked = item.likedBy.includes(data.me.employeeId);
                      return (
                        <li
                          key={item.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/60"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="text-sm text-slate-800 dark:text-slate-100">
                              <span className="font-semibold">{item.fromName}</span> praised{" "}
                              <span className="font-semibold">{item.toName}</span>
                            </p>
                            <Badge variant={item.kind === "on_spot" ? "default" : "secondary"}>
                              {item.kind === "on_spot" ? (
                                <span className="inline-flex items-center gap-1">
                                  <Award className="h-3 w-3" />
                                  {kindLabel(item.kind)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1">
                                  <HandMetal className="h-3 w-3" />
                                  {kindLabel(item.kind)}
                                </span>
                              )}
                            </Badge>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                            {item.body}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="rounded-md bg-orange-50 px-2 py-0.5 font-medium text-orange-800 dark:bg-orange-950/50 dark:text-orange-200">
                              #{item.tag}
                            </span>
                            <span>{formatDate(item.createdAt)}</span>
                            <span>
                              {item.likedBy.length} reaction{item.likedBy.length === 1 ? "" : "s"} ·{" "}
                              {item.comments.length} comment{item.comments.length === 1 ? "" : "s"}
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant={liked ? "default" : "outline"}
                              disabled={praiseBusy}
                              onClick={() => void likePraise(item.id)}
                            >
                              <Heart className="h-3.5 w-3.5" />
                              {liked ? "Liked" : "Like"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setOpenComments((current) => ({
                                  ...current,
                                  [item.id]: !current[item.id],
                                }))
                              }
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Comment
                            </Button>
                          </div>
                          {openComments[item.id] ? (
                            <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                              {item.comments.map((comment) => (
                                <div key={comment.id} className="text-sm">
                                  <span className="font-medium text-slate-800 dark:text-slate-100">
                                    {comment.authorName}
                                  </span>
                                  <span className="text-slate-600 dark:text-slate-300">
                                    {" "}
                                    {comment.body}
                                  </span>
                                </div>
                              ))}
                              <form
                                className="flex gap-2"
                                onSubmit={(event) => {
                                  event.preventDefault();
                                  void commentPraise(item.id);
                                }}
                              >
                                <input
                                  value={commentDrafts[item.id] ?? ""}
                                  onChange={(event) =>
                                    setCommentDrafts((current) => ({
                                      ...current,
                                      [item.id]: event.target.value,
                                    }))
                                  }
                                  placeholder="Write a comment"
                                  className="h-9 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                                  required
                                />
                                <Button type="submit" size="sm" disabled={praiseBusy}>
                                  Send
                                </Button>
                              </form>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section className={card}>
            <div className="flex flex-wrap gap-2">
              <ScopeButton active={celebrate === "birthdays"} onClick={() => setCelebrate("birthdays")}>
                <Cake className="h-3.5 w-3.5" /> {view.birthdays.length} birthdays
              </ScopeButton>
              <ScopeButton active={celebrate === "anniversaries"} onClick={() => setCelebrate("anniversaries")}>
                <Award className="h-3.5 w-3.5" /> {view.anniversaries.length} anniversaries
              </ScopeButton>
              <ScopeButton active={celebrate === "joiners"} onClick={() => setCelebrate("joiners")}>
                <UserPlus className="h-3.5 w-3.5" /> {view.joiners.length} new joinees
              </ScopeButton>
            </div>
            <ul className="mt-4 space-y-3">
              {celebrate === "birthdays"
                ? view.birthdays.map((item) => (
                    <PersonLine key={item.person.id} person={item.person} detail={item.detail} />
                  ))
                : null}
              {celebrate === "anniversaries"
                ? view.anniversaries.map((item) => (
                    <PersonLine key={item.person.id} person={item.person} detail={item.detail} />
                  ))
                : null}
              {celebrate === "joiners"
                ? view.joiners.map((item) => (
                    <PersonLine key={item.person.id} person={item.person} detail={item.detail} />
                  ))
                : null}
            </ul>
            {celebrate === "birthdays" && view.birthdays.length === 0 ? (
              <EmptyLine title="No birthdays soon" detail="Nothing in the next six weeks for this view." />
            ) : null}
            {celebrate === "anniversaries" && view.anniversaries.length === 0 ? (
              <EmptyLine title="No work anniversaries soon" detail="The next ones are further out." />
            ) : null}
            {celebrate === "joiners" && view.joiners.length === 0 ? (
              <EmptyLine title="No new joinees" detail="Nobody in this view joined recently or is on probation." />
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}

function buildView(data: OverviewResponse, scope: string) {
  const me = data.employees.find((person) => person.id === data.me.employeeId) ?? null;
  const inScope = (person: EmployeeRecord) => scope === "all" || person.department === scope;
  const people = data.employees.filter(inScope);
  const onLeave = people.filter((person) => coversToday(data.leave.requests, person.id) || person.status === "on_leave");
  const away = new Set(onLeave.map((person) => person.id));
  const remote = people.filter((person) => person.workMode === "Remote" && !away.has(person.id));
  const pendingIds = new Set((data.leave.pendingForMe ?? []).map((item) => item.id));
  const inbox = data.leave.requests
    .filter((item) => item.status === "pending")
    .filter((item) => item.employeeId === data.me.employeeId || pendingIds.has(item.id))
    .map((item) => ({
      ...item,
      hint:
        item.employeeId === data.me.employeeId
          ? `Waiting on ${item.approverName}`
          : "Waiting for your approval",
    }));
  const asOf = asOfDate();
  const today = data.attendance.days.find((day) => day.date === asOf);
  const timeToday = describeToday(today);
  const upcoming = data.holidays.filter((holiday) => holiday.date >= asOf);
  const birthdays = people
    .map((person) => ({ person, delta: daysUntil(person.dateOfBirth) }))
    .filter((item) => item.delta >= 0 && item.delta <= 45)
    .sort((a, b) => a.delta - b.delta)
    .map((item) => ({ person: item.person, detail: whenLabel(item.delta, item.person.dateOfBirth) }));
  const anniversaries = people
    .map((person) => ({ person, delta: daysUntil(person.joinDate), years: yearsOn(person.joinDate) }))
    .filter((item) => item.years >= 1 && item.delta >= -7 && item.delta <= 45)
    .sort((a, b) => a.delta - b.delta)
    .map((item) => ({
      person: item.person,
      detail: `${item.years} year${item.years === 1 ? "" : "s"} · ${whenLabel(item.delta, item.person.joinDate)}`,
    }));
  const joiners = people
    .filter((person) => person.status === "probation" || person.joinDate >= "2025-01-01")
    .sort((a, b) => b.joinDate.localeCompare(a.joinDate))
    .map((person) => ({
      person,
      detail:
        person.status === "probation"
          ? `On probation · joined ${formatDate(person.joinDate)}`
          : `Joined ${formatDate(person.joinDate)}`,
    }));

  return {
    me,
    inbox,
    onLeave,
    remote,
    upcoming,
    birthdays,
    anniversaries,
    joiners,
    timeToday,
    todayLabel: new Intl.DateTimeFormat("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(`${asOf}T12:00:00`)),
  };
}

function coversToday(requests: LeaveRequest[], employeeId: string) {
  const asOf = asOfDate();
  return requests.some(
    (item) =>
      item.status === "approved" &&
      item.employeeId === employeeId &&
      item.from <= asOf &&
      item.to >= asOf,
  );
}

function nextOccurrence(iso: string) {
  const asOf = asOfDate();
  const year = Number(asOf.slice(0, 4));
  const monthDay = iso.slice(5, 10);
  const thisYear = `${year}-${monthDay}`;
  return thisYear >= asOf ? thisYear : `${year + 1}-${monthDay}`;
}

function daysUntil(iso: string) {
  const target = new Date(`${nextOccurrence(iso)}T12:00:00`);
  const today = new Date(`${asOfDate()}T12:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function yearsOn(joinDate: string) {
  return Number(asOfDate().slice(0, 4)) - Number(joinDate.slice(0, 4));
}

function whenLabel(delta: number, iso: string) {
  const shown = formatDate(nextOccurrence(iso));
  if (delta === 0) return "Today";
  if (delta === 1) return "Tomorrow";
  if (delta > 1) return `In ${delta} days · ${shown}`;
  if (delta === -1) return "Yesterday";
  return `${Math.abs(delta)} days ago · ${shown}`;
}

function describeToday(day: AttendanceSummary["days"][number] | undefined) {
  if (!day) return "No attendance row for today.";
  if (day.status === "leave") return "You are on leave today.";
  if (day.status === "holiday") return "Today is a holiday.";
  if (day.status === "weekend") return "Today is a weekend.";
  if (day.status === "absent") return "You are marked absent today.";
  if (day.checkIn && day.checkOut) {
    return `Time today · In ${day.checkIn} · Out ${day.checkOut}${day.lateMinutes ? ` · ${day.lateMinutes} min late` : ""}`;
  }
  return "Time today · Present";
}

function holidayLabel(type: Holiday["type"]) {
  if (type === "optional") return "Optional holiday";
  if (type === "regional") return "Regional holiday";
  return "National holiday";
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
      {children}
    </h3>
  );
}

function CardTitle({
  icon,
  title,
  href,
  action,
}: {
  icon: ReactNode;
  title: string;
  href: string;
  action: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
        <span className="text-orange-800 dark:text-orange-300">{icon}</span>
        {title}
      </h3>
      <Link href={href} className="text-xs font-medium text-orange-800 dark:text-orange-300">
        {action}
      </Link>
    </div>
  );
}

function PeopleRow({ people, empty }: { people: EmployeeRecord[]; empty: string }) {
  if (people.length === 0) return <EmptyLine title={empty} detail="" />;
  return (
    <ul className="mt-3 flex flex-wrap gap-3">
      {people.map((person) => (
        <li key={person.id}>
          <Link href={`/employees/${person.id}`} className="flex items-center gap-2">
            <Avatar className="h-9 w-9">
              <AvatarFallback className="text-[11px]">{person.avatarInitials}</AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">{fullName(person)}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{person.department}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function PersonLine({ person, detail }: { person: EmployeeRecord; detail: string }) {
  return (
    <li>
      <Link href={`/employees/${person.id}`} className="flex items-center gap-3">
        <Avatar className="h-9 w-9">
          <AvatarFallback className="text-[11px]">{person.avatarInitials}</AvatarFallback>
        </Avatar>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">{fullName(person)}</span>
          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{detail}</span>
        </span>
      </Link>
    </li>
  );
}

function EmptyLine({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="mt-3">
      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{title}</p>
      {detail ? <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{detail}</p> : null}
    </div>
  );
}

function ActionLink({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-3 text-sm font-medium text-slate-800 hover:border-orange-700/40 hover:bg-orange-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-orange-950/50"
    >
      <span className="text-orange-800 dark:text-orange-300">{icon}</span>
      {label}
    </Link>
  );
}

function ScopeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "inline-flex items-center gap-1.5 rounded-full bg-orange-800 px-3 py-1.5 text-xs font-medium text-white dark:bg-orange-700"
          : "inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
      }
    >
      {children}
    </button>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
    >
      {children}
    </button>
  );
}

function Metric({ label, value, hint, href }: { label: string; value: string; hint: string; href: string }) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft transition hover:border-orange-700/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-orange-400/40"
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">{value}</p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{hint}</p>
    </Link>
  );
}
