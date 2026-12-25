"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckSquare, Plus, Search } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDays, asOfDate } from "@/lib/clock";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { cn, formatDate } from "@/lib/utils";
import type {
  AgendaTemplate,
  MeetingActionItem,
  OneOnOneMeeting,
} from "@/lib/performance";

type Payload = {
  role: string;
  viewerName: string;
  data: {
    meetings: OneOnOneMeeting[];
    actionItems: MeetingActionItem[];
    templates: AgendaTemplate[];
    participants: { id: string; name: string; designation: string }[];
  };
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900";

export default function MeetingsPage() {
  const [tab, setTab] = useState<"meetings" | "actions" | "templates">("meetings");
  const [status, setStatus] = useState<"upcoming" | "pending" | "completed">("upcoming");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    participantId: "",
    title: "1:1 meeting",
    scheduledAt: "",
    type: "check_in",
    agenda: "",
  });
  const [actionDraft, setActionDraft] = useState({ meetingId: "", title: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<Payload>("/api/performance?section=meetings");
      setData(response);
      setForm((current) =>
        current.participantId
          ? current
          : {
              ...current,
              participantId: response.data.participants[0]?.id ?? "",
              scheduledAt: current.scheduledAt || `${addDays(asOfDate(), 1)}T11:00`,
            },
      );
      setActionDraft((current) =>
        current.meetingId
          ? current
          : {
              ...current,
              meetingId: response.data.meetings[0]?.id ?? "",
            },
      );
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load meetings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.data.meetings.filter((item) => {
      if (item.status !== status) return false;
      if (!query.trim()) return true;
      const haystack = `${item.title} ${item.hostName} ${item.participantName}`.toLowerCase();
      return haystack.includes(query.trim().toLowerCase());
    });
  }, [data, query, status]);

  async function schedule(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "POST",
        body: JSON.stringify({
          action: "schedule_meeting",
          ...form,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
        }),
      });
      setShowForm(false);
      setNotice("1:1 meeting scheduled.");
      setStatus("upcoming");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not schedule meeting.");
    } finally {
      setBusy(false);
    }
  }

  async function markComplete(id: string) {
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "PATCH",
        body: JSON.stringify({ action: "update_meeting", id, status: "completed" }),
      });
      setNotice("Meeting marked completed.");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update meeting.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleAction(id: string) {
    setBusy(true);
    try {
      await apiFetch("/api/performance", {
        method: "PATCH",
        body: JSON.stringify({ action: "toggle_action", id }),
      });
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update action.");
    } finally {
      setBusy(false);
    }
  }

  async function addAction(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "POST",
        body: JSON.stringify({ action: "add_action", ...actionDraft }),
      });
      setActionDraft((current) => ({ ...current, title: "" }));
      setNotice("Action item added.");
      setTab("actions");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not add action.");
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <LoadingState label="Loading 1:1 meetings…" />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">1:1 meetings</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Discover meetings you’ve initiated or ones where you’re involved as a participant.
          </p>
        </div>
        <Button onClick={() => setShowForm((value) => !value)} disabled={busy}>
          <Plus className="h-4 w-4" />
          Schedule 1:1 meeting
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: "meetings", label: "My Meetings" },
          { id: "actions", label: "Action Items" },
          { id: "templates", label: "Agenda Templates" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={cn(
              "rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em]",
              tab === item.id
                ? "bg-orange-800 text-white dark:bg-orange-700"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800",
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
        <form onSubmit={schedule} className={`${card} grid gap-3 md:grid-cols-2`}>
          <div className="space-y-2">
            <Label htmlFor="participant">Participant</Label>
            <select
              id="participant"
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={form.participantId}
              onChange={(event) =>
                setForm((current) => ({ ...current, participantId: event.target.value }))
              }
              required
            >
              {data.data.participants.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} · {person.designation}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="when">Date & time</Label>
            <Input
              id="when"
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(event) =>
                setForm((current) => ({ ...current, scheduledAt: event.target.value }))
              }
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="type">Type</Label>
            <select
              id="type"
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={form.type}
              onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}
            >
              <option value="check_in">Check-in</option>
              <option value="career">Career</option>
              <option value="feedback">Feedback</option>
            </select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="agenda">Agenda</Label>
            <Input
              id="agenda"
              value={form.agenda}
              onChange={(event) => setForm((current) => ({ ...current, agenda: event.target.value }))}
              placeholder="Topics to cover"
            />
          </div>
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit" disabled={busy || data.data.participants.length === 0}>
              Save meeting
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {tab === "meetings" ? (
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <aside className={`${card} space-y-1 p-2`}>
            {(["upcoming", "pending", "completed"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setStatus(item)}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm",
                  status === item
                    ? "bg-orange-50 font-medium text-orange-900 dark:bg-orange-950/50 dark:text-orange-100"
                    : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800",
                )}
              >
                <span className="capitalize">{item} meetings</span>
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {data.data.meetings.filter((meeting) => meeting.status === item).length}
                </span>
              </button>
            ))}
          </aside>

          <section className="space-y-3">
            <div className={`${card} flex flex-wrap items-center gap-2`}>
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <Input
                  className="pl-9"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search meetings"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className={`${card} py-16 text-center`}>
                <CalendarDays className="mx-auto h-10 w-10 text-slate-400 dark:text-slate-500" />
                <p className="mt-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                  No meetings in this view
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Adjust filters or schedule a new 1:1 meeting.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {filtered.map((meeting) => (
                  <li key={meeting.id} className={card}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {meeting.title}
                          </h4>
                          <Badge>{meeting.type.replace(/_/g, " ")}</Badge>
                        </div>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                          {meeting.hostName} with {meeting.participantName}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {formatDate(meeting.scheduledAt.slice(0, 10))} ·{" "}
                          {new Date(meeting.scheduledAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          · {meeting.durationMins} mins
                        </p>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                          {meeting.agenda}
                        </p>
                      </div>
                      {meeting.status !== "completed" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void markComplete(meeting.id)}
                        >
                          Mark completed
                        </Button>
                      ) : (
                        <Badge variant="success">Completed</Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {tab === "actions" ? (
        <div className="space-y-3">
          <form onSubmit={addAction} className={`${card} grid gap-3 md:grid-cols-[1fr_1.2fr_auto]`}>
            <select
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={actionDraft.meetingId}
              onChange={(event) =>
                setActionDraft((current) => ({ ...current, meetingId: event.target.value }))
              }
            >
              {data.data.meetings.map((meeting) => (
                <option key={meeting.id} value={meeting.id}>
                  {meeting.title} · {meeting.participantName}
                </option>
              ))}
            </select>
            <Input
              value={actionDraft.title}
              onChange={(event) =>
                setActionDraft((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="New action item"
              required
            />
            <Button type="submit" disabled={busy}>
              Add action
            </Button>
          </form>
          <ul className="space-y-2">
            {data.data.actionItems.map((item) => (
              <li key={item.id} className={`${card} flex items-center justify-between gap-3`}>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      item.done
                        ? "text-slate-400 dark:text-slate-500 line-through"
                        : "text-slate-900 dark:text-slate-100",
                    )}
                  >
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {item.ownerName} · due {formatDate(item.dueDate)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void toggleAction(item.id)}
                >
                  <CheckSquare className="h-4 w-4" />
                  {item.done ? "Reopen" : "Done"}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === "templates" ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.data.templates.map((template) => (
            <li key={template.id} className={card}>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {template.name}
              </h4>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Created by {template.createdBy}
              </p>
              <ol className="mt-3 list-decimal space-y-1 pl-4 text-sm text-slate-600 dark:text-slate-300">
                {template.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
              <Button
                className="mt-4"
                size="sm"
                variant="outline"
                onClick={() => {
                  setForm((current) => ({
                    ...current,
                    title: template.name,
                    agenda: template.items.join(" · "),
                    type: template.name.toLowerCase().includes("career") ? "career" : "check_in",
                  }));
                  setShowForm(true);
                  setTab("meetings");
                }}
              >
                Use template
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
