"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Briefcase,
  FileSearch,
  GraduationCap,
  Headphones,
  Layers,
  Receipt,
  Scale,
  ShieldCheck,
  UserPlus,
  Workflow,
} from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import type { FeatureArtVariant } from "@/components/feature-art";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError, refreshNotifications } from "@/lib/client-api";
import { asOfDate } from "@/lib/clock";
import { MODULE_META, type ModuleId } from "@/lib/permissions/catalog";

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900";

const HERO: Record<
  string,
  { variant: FeatureArtVariant; badge: string; icon: typeof Briefcase; title: string }
> = {
  recruitment: { variant: "recruitment", badge: "Talent pipeline", icon: Briefcase, title: "Hire with a clear pipeline" },
  onboarding: { variant: "onboarding", badge: "Day-one ready", icon: UserPlus, title: "Guide every new joiner" },
  expenses: { variant: "expenses", badge: "Claims desk", icon: Receipt, title: "Submit and approve claims" },
  learning: { variant: "learning", badge: "Growth", icon: GraduationCap, title: "Courses and skill paths" },
  assets: { variant: "assets", badge: "IT inventory", icon: Layers, title: "Track assigned equipment" },
  helpdesk: { variant: "helpdesk", badge: "Support", icon: Headphones, title: "Resolve employee tickets" },
  reports: { variant: "reports", badge: "Insights", icon: FileSearch, title: "HR and payroll analytics" },
  compliance: { variant: "compliance", badge: "Statutory", icon: Scale, title: "PF, ESI, PT, and TDS ready" },
  workflows: { variant: "workflows", badge: "Automation", icon: Workflow, title: "Approval flows that scale" },
  audit: { variant: "audit", badge: "Trail", icon: ShieldCheck, title: "Login and change history" },
};

type Access = {
  canCreate: boolean;
  canEdit: boolean;
  canApprove: boolean;
  canReject: boolean;
  canExport: boolean;
  canConfigure: boolean;
};

type Person = { id: string; name: string; department: string };

type AssetRow = {
  id: string;
  tag: string;
  name: string;
  category: string;
  status: string;
  employeeId: string | null;
  employeeName: string;
  serial: string;
  model: string;
  os: string;
  notes: string;
  updatedAt: string | null;
};

type EmployeeEquipment = {
  id: string;
  name: string;
  department: string;
  designation: string;
  assets: AssetRow[];
  pendingUpdate: boolean;
};

type Payload = {
  slug: string;
  access: Access;
  people: Person[];
  stats: { label: string; value: string | number }[];
  rows?: Record<string, unknown>[];
  jobs?: Record<string, unknown>[];
  candidates?: Record<string, unknown>[];
  courses?: Record<string, unknown>[];
  enrollments?: Record<string, unknown>[];
  queues?: { expenses: number; onboarding: number; leave: string };
  viewer?: { employeeId: string; canManageChecklist: boolean };
  canManageAssets?: boolean;
  companyAssets?: boolean;
  employees?: EmployeeEquipment[];
  updateRequests?: { id: string; employeeId: string; employeeName: string; message: string; status: string; requestedAt: string }[];
  message?: string;
};

function statusTone(value: string) {
  if (["completed", "done", "paid", "filed", "closed", "joined", "approved"].includes(value)) return "success" as const;
  if (["rejected", "repair", "high"].includes(value)) return "danger" as const;
  if (["pending", "due", "open", "active", "in_progress"].includes(value)) return "warning" as const;
  return "secondary" as const;
}

export default function ModulePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const meta = MODULE_META[slug as ModuleId];
  const hero = HERO[slug];
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<Payload>(`/api/modules/${slug}`);
      setData(response);
      const first = (response.rows?.[0]?.id as string | undefined) ?? null;
      setSelectedId((current) => current ?? first);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not load this module.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<Payload>(`/api/modules/${slug}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setData(response);
      setNotice(response.message ?? "Saved.");
      refreshNotifications();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not save this change.");
    } finally {
      setBusy(false);
    }
  }

  const selected = useMemo(
    () => data?.rows?.find((row) => row.id === selectedId) ?? data?.rows?.[0] ?? null,
    [data, selectedId],
  );

  function exportCsv() {
    if (!data?.rows?.length) return;
    const keys = Object.keys(data.rows[0]).filter((key) => typeof data.rows?.[0]?.[key] !== "object");
    const lines = [keys.join(","), ...data.rows.map((row) => keys.map((key) => JSON.stringify(row[key] ?? "")).join(","))];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!meta || !hero) {
    return <ErrorState message="This module is not available." />;
  }

  return (
    <div className="animate-fade-in space-y-4">
      <PageHeader
        eyebrow="Module"
        title={meta.label}
        description={meta.description}
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: meta.label },
        ]}
        action={
          data?.access.canExport ? (
            <Button type="button" variant="outline" onClick={exportCsv}>
              Export CSV
            </Button>
          ) : null
        }
      />

      <FeatureHero
        variant={hero.variant}
        badge={hero.badge}
        badgeIcon={hero.icon}
        kicker="Live"
        title={hero.title}
        description={meta.description}
        stats={data?.stats ?? []}
      />

      {notice ? <p className="text-sm text-orange-800 dark:text-orange-200">{notice}</p> : null}
      {loading ? <LoadingState label={`Loading ${meta.label}…`} /> : null}
      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && !error && data ? (
        <ModuleBody
          slug={slug}
          data={data}
          busy={busy}
          selected={selected}
          onSelect={setSelectedId}
          onAct={act}
        />
      ) : null}
    </div>
  );
}

function ModuleBody({
  slug,
  data,
  busy,
  selected,
  onSelect,
  onAct,
}: {
  slug: string;
  data: Payload;
  busy: boolean;
  selected: Record<string, unknown> | null;
  onSelect: (id: string) => void;
  onAct: (body: Record<string, unknown>) => Promise<void>;
}) {
  if (slug === "onboarding") return <OnboardingPanel data={data} busy={busy} selected={selected} onSelect={onSelect} onAct={onAct} />;
  if (slug === "recruitment") return <RecruitmentPanel data={data} busy={busy} onAct={onAct} />;
  if (slug === "expenses") return <ExpensesPanel data={data} busy={busy} onAct={onAct} />;
  if (slug === "learning") return <LearningPanel data={data} busy={busy} onAct={onAct} />;
  if (slug === "assets") return <AssetsPanel data={data} busy={busy} onAct={onAct} />;
  if (slug === "helpdesk") return <HelpdeskPanel data={data} busy={busy} selected={selected} onSelect={onSelect} onAct={onAct} />;
  if (slug === "reports") return <ReportsPanel data={data} />;
  if (slug === "compliance") return <CompliancePanel data={data} busy={busy} onAct={onAct} />;
  if (slug === "workflows") return <WorkflowsPanel data={data} busy={busy} onAct={onAct} />;
  return <AuditPanel data={data} />;
}

function OnboardingPanel({
  data,
  busy,
  selected,
  onSelect,
  onAct,
}: {
  data: Payload;
  busy: boolean;
  selected: Record<string, unknown> | null;
  onSelect: (id: string) => void;
  onAct: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [employeeId, setEmployeeId] = useState(data.people[0]?.id ?? "");
  const [buddyId, setBuddyId] = useState(data.people[1]?.id ?? data.people[0]?.id ?? "");
  const tasks = (selected?.tasks as { id: string; label: string; done: boolean; owner: string }[] | undefined) ?? [];
  const doneCount = tasks.filter((task) => task.done).length;
  const progress = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const ownCase = Boolean(selected && data.viewer?.employeeId === selected.employeeId);

  function canToggle(task: { owner: string }) {
    if (!selected) return false;
    if (data.viewer?.canManageChecklist) return true;
    return ownCase && task.owner === "employee";
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <section className={card}>
        <h2 className="text-sm font-semibold">New joiners</h2>
        <p className="mt-1 text-xs text-slate-500">Track joining tasks, documents, and verification for each person.</p>
        <div className="mt-3 space-y-2">
          {(data.rows ?? []).length === 0 ? (
            <EmptyState title="No onboarding yet" description="A checklist opens automatically when a new employee is added." />
          ) : (
            data.rows?.map((row) => {
              const rowTasks = (row.tasks as { done: boolean }[] | undefined) ?? [];
              const rowDone = rowTasks.filter((task) => task.done).length;
              const active = String(row.id) === String(selected?.id ?? "");
              return (
                <button
                  key={String(row.id)}
                  type="button"
                  onClick={() => onSelect(String(row.id))}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${
                    active
                      ? "border-orange-400 bg-orange-50 dark:border-orange-500/60 dark:bg-orange-500/10"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span>
                    <span className="block text-sm font-medium">{String(row.employeeName)}</span>
                    <span className="text-xs text-slate-500">
                      Buddy: {String(row.buddyName)} · Joined {String(row.joinDate)} · {rowDone}/{rowTasks.length} tasks
                    </span>
                  </span>
                  <Badge variant={statusTone(String(row.status))}>{String(row.status)}</Badge>
                </button>
              );
            })
          )}
        </div>
        {data.access.canCreate ? (
          <form
            className="mt-4 grid gap-2 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              void onAct({ action: "start", employeeId, buddyId });
            }}
          >
            <div>
              <Label htmlFor="joiner">New joiner</Label>
              <select id="joiner" className="mt-1 w-full rounded-md border border-slate-300 bg-transparent px-2 py-2 text-sm" value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
                {data.people.map((person) => (
                  <option key={person.id} value={person.id}>{person.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="buddy">Buddy</Label>
              <select id="buddy" className="mt-1 w-full rounded-md border border-slate-300 bg-transparent px-2 py-2 text-sm" value={buddyId} onChange={(event) => setBuddyId(event.target.value)}>
                {data.people.map((person) => (
                  <option key={person.id} value={person.id}>{person.name}</option>
                ))}
              </select>
            </div>
            <Button type="submit" disabled={busy || !employeeId} className="sm:col-span-2">Start onboarding</Button>
          </form>
        ) : null}
      </section>

      <section className={card}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Day-one checklist</h2>
            <p className="mt-1 text-xs text-slate-500">{selected ? String(selected.employeeName) : "Select a joiner"}</p>
          </div>
          {selected ? <Badge variant={statusTone(String(selected.status))}>{progress}%</Badge> : null}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className="h-full rounded-full bg-orange-500" style={{ width: `${progress}%` }} />
        </div>
        <ul className="mt-3 space-y-2">
          {tasks.map((task) => {
            const allowed = canToggle(task);
            return (
              <li key={task.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                <span className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                      task.done ? "bg-emerald-500 text-white" : "border border-slate-300 text-slate-400 dark:border-slate-600"
                    }`}
                  >
                    {task.done ? "✓" : ""}
                  </span>
                  <span>
                    <span className="block text-sm">{task.label}</span>
                    <span className="text-xs capitalize text-slate-500">{task.owner}</span>
                  </span>
                </span>
                {allowed ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={task.done ? "outline" : "default"}
                    disabled={busy}
                    onClick={() => void onAct({ action: "toggle_task", id: selected?.id, taskId: task.id })}
                  >
                    {task.done ? "Reopen" : "Mark done"}
                  </Button>
                ) : (
                  <span className="text-xs text-slate-500">{task.done ? "Done" : `Waiting on ${task.owner}`}</span>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          Documents and policy sign-off stay on this checklist. Open Documents when a joiner still needs to upload joining papers.
        </p>
      </section>
    </div>
  );
}

function RecruitmentPanel({ data, busy, onAct }: { data: Payload; busy: boolean; onAct: (body: Record<string, unknown>) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Engineering");
  const [jobId, setJobId] = useState(String(data.jobs?.[0]?.id ?? ""));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}>
        <h2 className="text-sm font-semibold">Open jobs</h2>
        <ul className="mt-3 space-y-2">
          {data.jobs?.map((job) => (
            <li key={String(job.id)} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
              <span>
                <span className="block text-sm font-medium">{String(job.title)}</span>
                <span className="text-xs text-slate-500">{String(job.department)} · {String(job.openings)} openings{job.published ? ` · ${String(job.board || "Career page")}` : ""}</span>
              </span>
              <span className="flex items-center gap-2">
                <Badge variant={statusTone(String(job.status))}>{String(job.status)}</Badge>
                {data.access.canEdit && job.status === "open" && !job.published ? (
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onAct({ action: "publish_job", id: job.id, board: "Career page" })}>Publish</Button>
                ) : null}
                {data.access.canEdit && job.status === "open" ? (
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onAct({ action: "close_job", id: job.id })}>Close</Button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        {data.access.canCreate ? (
          <form className="mt-4 grid gap-2" onSubmit={(event) => { event.preventDefault(); void onAct({ action: "add_job", title, department, openings: 1 }); setTitle(""); }}>
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Job title" />
            <Input value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="Department" />
            <Button type="submit" disabled={busy}>Add job</Button>
          </form>
        ) : null}
      </section>
      <section className={card}>
        <h2 className="text-sm font-semibold">Candidates</h2>
        <ul className="mt-3 space-y-2">
          {data.candidates?.map((candidate) => (
            <li key={String(candidate.id)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{String(candidate.name)}</span>
                <Badge variant={statusTone(String(candidate.stage))}>{String(candidate.stage)}</Badge>
              </div>
              {candidate.skills ? <p className="mt-1 text-xs text-slate-500">Skills: {String(candidate.skills)}</p> : null}
              {candidate.score ? <p className="text-xs text-slate-500">Scorecard: {String(candidate.score)} {String(candidate.scoreNote || "")}</p> : null}
              {data.access.canEdit ? (
                <form className="mt-2 grid gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void onAct({ action: "parse_resume", id: candidate.id, resume: form.get("resume") });
                }}>
                  <Input name="resume" placeholder="Paste resume text" />
                  <Button type="submit" size="sm" variant="outline" disabled={busy}>Parse resume</Button>
                </form>
              ) : null}
              {data.access.canEdit ? (
                <form className="mt-2 flex gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void onAct({ action: "score_candidate", id: candidate.id, score: form.get("score"), note: form.get("note") });
                }}>
                  <Input name="score" placeholder="1 to 5" className="w-20" />
                  <Input name="note" placeholder="Scorecard note" />
                  <Button type="submit" size="sm" disabled={busy}>Save score</Button>
                </form>
              ) : null}
              {data.access.canEdit ? (
                <select
                  className="mt-2 w-full rounded-md border border-slate-300 bg-transparent px-2 py-1 text-sm"
                  value={String(candidate.stage)}
                  disabled={busy}
                  onChange={(event) => void onAct({ action: "move_candidate", id: candidate.id, stage: event.target.value })}
                >
                  {["applied", "screening", "interview", "offer", "joined", "rejected"].map((stage) => (
                    <option key={stage} value={stage}>{stage}</option>
                  ))}
                </select>
              ) : null}
            </li>
          ))}
        </ul>
        {data.access.canCreate ? (
          <form className="mt-4 grid gap-2" onSubmit={(event) => { event.preventDefault(); void onAct({ action: "add_candidate", jobId, name, email }); setName(""); setEmail(""); }}>
            <select className="rounded-md border border-slate-300 bg-transparent px-2 py-2 text-sm" value={jobId} onChange={(event) => setJobId(event.target.value)}>
              {data.jobs?.filter((job) => job.status === "open").map((job) => (
                <option key={String(job.id)} value={String(job.id)}>{String(job.title)}</option>
              ))}
            </select>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Candidate name" />
            <Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" />
            <Button type="submit" disabled={busy}>Add candidate</Button>
          </form>
        ) : null}
      </section>
    </div>
  );
}

function ExpensesPanel({ data, busy, onAct }: { data: Payload; busy: boolean; onAct: (body: Record<string, unknown>) => Promise<void> }) {
  const [category, setCategory] = useState("Travel");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  return (
    <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
      {data.access.canCreate ? (
        <form className={`${card} grid gap-2`} onSubmit={(event: FormEvent) => { event.preventDefault(); void onAct({ action: "submit", category, amount, note, date: asOfDate() }); setAmount(""); setNote(""); }}>
          <h2 className="text-sm font-semibold">New claim</h2>
          <Label htmlFor="category">Category</Label>
          <Input id="category" value={category} onChange={(event) => setCategory(event.target.value)} />
          <Label htmlFor="amount">Amount</Label>
          <Input id="amount" value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" />
          <Label htmlFor="note">Note</Label>
          <Input id="note" value={note} onChange={(event) => setNote(event.target.value)} />
          <Button type="submit" disabled={busy}>Submit claim</Button>
        </form>
      ) : <div />}
      <section className={card}>
        <h2 className="text-sm font-semibold">Claims</h2>
        <ul className="mt-3 space-y-2">
          {data.rows?.map((row) => (
            <li key={String(row.id)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{String(row.employeeName)} · ₹{String(row.amount)}</span>
                <Badge variant={statusTone(String(row.status))}>{String(row.status)}</Badge>
              </div>
              <p className="text-xs text-slate-500">{String(row.category)} · {String(row.date)} · {String(row.note)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.access.canApprove && row.status === "pending" ? <Button type="button" size="sm" disabled={busy} onClick={() => void onAct({ action: "approve", id: row.id })}>Approve</Button> : null}
                {data.access.canReject && row.status === "pending" ? <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onAct({ action: "reject", id: row.id })}>Reject</Button> : null}
                {data.access.canEdit && row.status === "approved" ? <Button type="button" size="sm" disabled={busy} onClick={() => void onAct({ action: "pay", id: row.id })}>Mark paid</Button> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function LearningPanel({ data, busy, onAct }: { data: Payload; busy: boolean; onAct: (body: Record<string, unknown>) => Promise<void> }) {
  const [title, setTitle] = useState("");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}>
        <h2 className="text-sm font-semibold">Courses</h2>
        <ul className="mt-3 space-y-2">
          {data.courses?.map((course) => {
            const enrolled = data.enrollments?.some(
              (row) => row.courseId === course.id && row.employeeId === data.viewer?.employeeId,
            );
            return (
              <li key={String(course.id)} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                <span className="text-sm">{String(course.title)} · {String(course.hours)}h</span>
                <Button type="button" size="sm" disabled={busy || enrolled} onClick={() => void onAct({ action: "enroll", courseId: course.id })}>
                  {enrolled ? "Enrolled" : "Enroll"}
                </Button>
              </li>
            );
          })}
        </ul>
        {data.access.canCreate ? (
          <form className="mt-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); void onAct({ action: "add_course", title, hours: 2 }); setTitle(""); }}>
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Course title" />
            <Button type="submit" disabled={busy}>Add</Button>
          </form>
        ) : null}
      </section>
      <section className={card}>
        <h2 className="text-sm font-semibold">My learning and team progress</h2>
        <ul className="mt-3 space-y-2">
          {data.enrollments?.map((row) => (
            <li key={String(row.id)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-sm">{String(row.employeeName)}</span>
                <Badge variant={statusTone(String(row.status))}>{String(row.progress)}%</Badge>
              </div>
              <Button type="button" size="sm" className="mt-2" disabled={busy} onClick={() => void onAct({ action: "progress", id: row.id, progress: Math.min(100, Number(row.progress) + 20) })}>
                Add progress
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function AssetsPanel({ data, busy, onAct }: { data: Payload; busy: boolean; onAct: (body: Record<string, unknown>) => Promise<void> }) {
  const employees = data.employees ?? [];
  const manage = Boolean(data.canManageAssets);
  const companyList = Boolean(data.companyAssets) || manage;
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(employees[0]?.id ?? "");
  const [name, setName] = useState("");
  const [newSerial, setNewSerial] = useState("");
  const [newModel, setNewModel] = useState("");
  const [newOs, setNewOs] = useState("Windows 11");
  const [notifyMessage, setNotifyMessage] = useState("Please update your assigned device details.");
  const [assignees, setAssignees] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, { name: string; serial: string; model: string; os: string; notes: string }>>({});

  const filtered = employees.filter((row) =>
    `${row.name} ${row.department} ${row.designation}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = employees.find((row) => row.id === selectedId) ?? filtered[0] ?? employees[0] ?? null;
  const spare = ((data.rows ?? []) as AssetRow[]).filter((row) => row.status !== "assigned");
  const pendingMine = (data.updateRequests ?? []).filter(
    (row) => row.status === "pending" && row.employeeId === data.viewer?.employeeId,
  );

  function draftFor(asset: AssetRow) {
    return drafts[asset.id] ?? { name: asset.name, serial: asset.serial, model: asset.model, os: asset.os, notes: asset.notes };
  }

  function setDraft(asset: AssetRow, patch: Partial<{ name: string; serial: string; model: string; os: string; notes: string }>) {
    setDrafts((current) => ({ ...current, [asset.id]: { ...draftFor(asset), ...patch } }));
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(16rem,20rem)_1fr]">
      <section className={card}>
        <h2 className="text-sm font-semibold">{companyList ? "Employees and equipment" : "My equipment"}</h2>
        <p className="mt-1 text-xs text-slate-500">
          {manage
            ? "Every employee in this company, with the devices IT has assigned."
            : companyList
              ? "Assigned devices for every employee. Only IT Admin can assign equipment or ask for updates."
              : "Devices assigned to you. Update the details when IT asks."}
        </p>
        {companyList ? (
          <Input
            className="mt-3"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search employee"
          />
        ) : null}
        <ul className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto">
          {filtered.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className={`flex w-full items-start justify-between rounded-xl border px-3 py-2 text-left ${
                  selected?.id === row.id
                    ? "border-orange-300 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/40"
                    : "border-slate-200 dark:border-slate-800"
                }`}
                onClick={() => setSelectedId(row.id)}
              >
                <span>
                  <span className="block text-sm font-medium">{row.name}</span>
                  <span className="text-xs text-slate-500">
                    {row.department} · {row.assets.length} device{row.assets.length === 1 ? "" : "s"}
                  </span>
                </span>
                {row.pendingUpdate ? <Badge variant="warning">Update asked</Badge> : null}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-4">
        {pendingMine.length ? (
          <section className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-950 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-100">
            IT asked you to update your device details. {pendingMine[0]?.message}
          </section>
        ) : null}

        <section className={card}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">{selected ? selected.name : "Select an employee"}</h2>
              <p className="text-xs text-slate-500">
                {selected ? `${selected.designation} · ${selected.department}` : "Choose an employee to see assigned equipment."}
              </p>
            </div>
            {manage && selected ? (
              <Button
                type="button"
                size="sm"
                disabled={busy || selected.pendingUpdate}
                onClick={() => void onAct({ action: "request_update", employeeId: selected.id, message: notifyMessage })}
              >
                {selected.pendingUpdate ? "Update already requested" : "Notify to update device"}
              </Button>
            ) : null}
          </div>
          {manage && selected ? (
            <Input
              className="mt-3"
              value={notifyMessage}
              onChange={(event) => setNotifyMessage(event.target.value)}
              placeholder="Message for the employee"
            />
          ) : null}
          <ul className="mt-3 space-y-2">
            {(selected?.assets ?? []).length === 0 ? (
              <li className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-500 dark:border-slate-700">
                No equipment assigned.
              </li>
            ) : null}
            {(selected?.assets ?? []).map((asset) => {
              const draft = draftFor(asset);
              const own = asset.employeeId === data.viewer?.employeeId;
              const canEditDetails = manage || own;
              return (
                <li key={asset.id} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      <span className="block text-sm font-medium">{asset.name}</span>
                      <span className="text-xs text-slate-500">
                        {asset.tag} · {asset.category} · {asset.serial || "No serial"} · {asset.os || "OS not set"}
                      </span>
                    </span>
                    <Badge variant={statusTone(asset.status)}>{asset.status}</Badge>
                  </div>
                  {canEditDetails ? (
                    <form
                      className="mt-3 grid gap-2 sm:grid-cols-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void onAct({ action: "update_device", id: asset.id, ...draft });
                      }}
                    >
                      {manage ? (
                        <Input value={draft.name} onChange={(event) => setDraft(asset, { name: event.target.value })} placeholder="Device name" />
                      ) : null}
                      <Input value={draft.serial} onChange={(event) => setDraft(asset, { serial: event.target.value })} placeholder="Serial number" />
                      <Input value={draft.model} onChange={(event) => setDraft(asset, { model: event.target.value })} placeholder="Model" />
                      <Input value={draft.os} onChange={(event) => setDraft(asset, { os: event.target.value })} placeholder="Operating system" />
                      <Input value={draft.notes} onChange={(event) => setDraft(asset, { notes: event.target.value })} placeholder="Notes" />
                      <div className="sm:col-span-2">
                        <Button type="submit" size="sm" disabled={busy}>Save device details</Button>
                      </div>
                    </form>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">{asset.model}{asset.notes ? ` · ${asset.notes}` : ""}</p>
                  )}
                  {manage ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onAct({ action: "return", id: asset.id })}>Return</Button>
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onAct({ action: "repair", id: asset.id })}>Repair</Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        {manage ? (
          <section className={card}>
            <h2 className="text-sm font-semibold">Spare and repair stock</h2>
            <ul className="mt-3 space-y-2">
              {spare.map((asset) => {
                const employeeId = assignees[asset.id] ?? selected?.id ?? data.people[0]?.id ?? "";
                const draft = draftFor(asset);
                return (
                  <li key={asset.id} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        <span className="block text-sm font-medium">{asset.name}</span>
                        <span className="text-xs text-slate-500">{asset.tag} · {asset.serial}</span>
                      </span>
                      <Badge variant={statusTone(asset.status)}>{asset.status}</Badge>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <Input value={draft.name} onChange={(event) => setDraft(asset, { name: event.target.value })} placeholder="Device name" />
                      <Input value={draft.serial} onChange={(event) => setDraft(asset, { serial: event.target.value })} placeholder="Serial number" />
                      <Input value={draft.model} onChange={(event) => setDraft(asset, { model: event.target.value })} placeholder="Model" />
                      <Input value={draft.os} onChange={(event) => setDraft(asset, { os: event.target.value })} placeholder="Operating system" />
                      <Input className="sm:col-span-2" value={draft.notes} onChange={(event) => setDraft(asset, { notes: event.target.value })} placeholder="Notes" />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <select
                        className="rounded-md border border-slate-300 bg-transparent px-2 py-1 text-sm"
                        value={employeeId}
                        onChange={(event) => setAssignees((current) => ({ ...current, [asset.id]: event.target.value }))}
                      >
                        {data.people.map((person) => (
                          <option key={person.id} value={person.id}>{person.name}</option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void onAct({ action: "update_device", id: asset.id, ...draft })}
                      >
                        Save device details
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy || !employeeId}
                        onClick={() => void onAct({ action: "assign", id: asset.id, employeeId, ...draft })}
                      >
                        Assign
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <form
              className="mt-4 grid gap-2 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                void onAct({ action: "add_asset", name, category: "Laptop", serial: newSerial, model: newModel, os: newOs });
                setName("");
                setNewSerial("");
                setNewModel("");
                setNewOs("Windows 11");
              }}
            >
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Asset name" />
              <Input value={newSerial} onChange={(event) => setNewSerial(event.target.value)} placeholder="Serial number" />
              <Input value={newModel} onChange={(event) => setNewModel(event.target.value)} placeholder="Model" />
              <Input value={newOs} onChange={(event) => setNewOs(event.target.value)} placeholder="Operating system" />
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>Add asset</Button>
              </div>
            </form>
          </section>
        ) : null}
      </div>
    </div>
  );
}

function HelpdeskPanel({
  data,
  busy,
  selected,
  onSelect,
  onAct,
}: {
  data: Payload;
  busy: boolean;
  selected: Record<string, unknown> | null;
  onSelect: (id: string) => void;
  onAct: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [subject, setSubject] = useState("");
  const [detail, setDetail] = useState("");
  const [reply, setReply] = useState("");
  const replies = (selected?.replies as { by: string; text: string }[] | undefined) ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}>
        <h2 className="text-sm font-semibold">Tickets</h2>
        <ul className="mt-3 space-y-2">
          {data.rows?.map((row) => (
            <li key={String(row.id)}>
              <button type="button" className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left dark:border-slate-800" onClick={() => onSelect(String(row.id))}>
                <span>
                  <span className="block text-sm font-medium">{String(row.subject)}</span>
                  <span className="text-xs text-slate-500">{String(row.employeeName)}</span>
                </span>
                <Badge variant={statusTone(String(row.status))}>{String(row.status)}</Badge>
              </button>
            </li>
          ))}
        </ul>
        {data.access.canCreate ? (
          <form className="mt-4 grid gap-2" onSubmit={(event) => { event.preventDefault(); void onAct({ action: "raise", subject, detail, priority: "normal" }); setSubject(""); setDetail(""); }}>
            <Input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" />
            <Input value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="What do you need?" />
            <Button type="submit" disabled={busy}>Raise ticket</Button>
          </form>
        ) : null}
      </section>
      <section className={card}>
        <h2 className="text-sm font-semibold">{selected ? String(selected.subject) : "Select a ticket"}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{selected ? String(selected.detail) : ""}</p>
        <ul className="mt-3 space-y-2">
          {replies.map((item, index) => (
            <li key={`${item.by}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800">{item.by}: {item.text}</li>
          ))}
        </ul>
        {selected ? (
          <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void onAct({ action: "reply", id: selected.id, text: reply }); setReply(""); }}>
            <Input value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply" />
            <Button type="submit" disabled={busy}>Send</Button>
          </form>
        ) : null}
        {data.access.canEdit && selected ? (
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onAct({ action: "status", id: selected.id, status: "in_progress" })}>In progress</Button>
            <Button type="button" size="sm" disabled={busy} onClick={() => void onAct({ action: "status", id: selected.id, status: "closed" })}>Close</Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function ReportsPanel({ data }: { data: Payload }) {
  return (
    <section className={card}>
      <h2 className="text-sm font-semibold">Live company report</h2>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {data.rows?.map((row) => (
          <div key={String(row.label)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
            <dt className="text-xs text-slate-500">{String(row.label)}</dt>
            <dd className="text-lg font-semibold">{String(row.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CompliancePanel({ data, busy, onAct }: { data: Payload; busy: boolean; onAct: (body: Record<string, unknown>) => Promise<void> }) {
  return (
    <section className={card}>
      <h2 className="text-sm font-semibold">Statutory calendar</h2>
      <ul className="mt-3 space-y-2">
        {data.rows?.map((row) => (
          <li key={String(row.id)} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
            <span>
              <span className="block text-sm font-medium">{String(row.code)} · {String(row.title)}</span>
              <span className="text-xs text-slate-500">{String(row.period)} · due {String(row.dueDate)}</span>
            </span>
            <span className="flex items-center gap-2">
              <Badge variant={statusTone(String(row.status))}>{String(row.status)}</Badge>
              {(data.access.canEdit || data.access.canConfigure) && row.status === "due" ? (
                <Button type="button" size="sm" disabled={busy} onClick={() => void onAct({ action: "file", id: row.id })}>Mark filed</Button>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WorkflowsPanel({ data, busy, onAct }: { data: Payload; busy: boolean; onAct: (body: Record<string, unknown>) => Promise<void> }) {
  return (
    <section className={card}>
      <h2 className="text-sm font-semibold">Approval flows</h2>
      <p className="mt-1 text-xs text-slate-500">
        Pending expenses: {data.queues?.expenses ?? 0} · Active onboarding: {data.queues?.onboarding ?? 0}
      </p>
      <ul className="mt-3 space-y-2">
        {data.rows?.map((row) => (
          <li key={String(row.id)} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
            <span>
              <span className="block text-sm font-medium">{String(row.name)}</span>
              <span className="text-xs text-slate-500">{String(row.trigger)} · {(row.steps as string[] | undefined)?.join(" → ")}</span>
            </span>
            <span className="flex items-center gap-2">
              <Badge variant={row.active ? "success" : "secondary"}>{row.active ? "active" : "paused"}</Badge>
              {data.access.canConfigure ? (
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onAct({ action: "toggle", id: row.id })}>
                  {row.active ? "Pause" : "Activate"}
                </Button>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AuditPanel({ data }: { data: Payload }) {
  return (
    <section className={card}>
      <h2 className="text-sm font-semibold">Change history</h2>
      <ul className="mt-3 space-y-2">
        {data.rows?.map((row) => (
          <li key={String(row.id)} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
            <p className="text-sm font-medium">{String(row.action)}</p>
            <p className="text-xs text-slate-500">{String(row.actorName)} · {String(row.at)}</p>
            <p className="text-sm">{String(row.detail)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
