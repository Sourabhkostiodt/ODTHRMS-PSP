"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Briefcase,
  CalendarDays,
  Clock3,
  Coffee,
  FileText,
  Globe2,
  Home,
  List,
} from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { WorkspacePage } from "@/components/workspace-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError, refreshNotifications } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type { AttendanceDay, AttendanceRequest, AttendanceSummary } from "@/lib/types";

type ClockSession = {
  mode: "office" | "wfh" | "onduty";
  checkIn: string | null;
  checkOut: string | null;
};

type AttendancePayload = {
  data: AttendanceSummary;
  clock: ClockSession;
  requests: AttendanceRequest[];
  meta: {
    monthLabel: string;
    asOf: string;
    week: AttendanceDay[];
    stats: { avgHours: number; onTimeArrival: number; presentDays: number; lateDays: number };
    canApprove?: boolean;
    viewerEmployeeId?: string;
    policy?: { requireSelfie: boolean; requireGeofence: boolean; radiusMeters: number };
    evidence?: { action: string; date: string; distanceMeters: number | null; selfie: string | null }[];
  };
  message?: string;
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900";

export default function AttendancePage() {
  const [data, setData] = useState<AttendancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<"log" | "calendar" | "requests">("log");
  const [hour24, setHour24] = useState(true);
  const [now, setNow] = useState("09:42:00");
  const [requestForm, setRequestForm] = useState({
    date: "",
    kind: "missing_punch" as AttendanceRequest["kind"],
    note: "",
    requestedIn: "09:30",
    requestedOut: "18:30",
  });
  const [comments, setComments] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<AttendancePayload>("/api/attendance");
      setData(response);
      setRequestForm((current) => ({
        ...current,
        date: current.date || response.meta?.asOf || "",
      }));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load attendance.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const tick = () => {
      const stamp = new Date();
      setNow(
        `${String(stamp.getHours()).padStart(2, "0")}:${String(stamp.getMinutes()).padStart(2, "0")}:${String(stamp.getSeconds()).padStart(2, "0")}`,
      );
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const weekLabels = useMemo(
    () => ["M", "T", "W", "T", "F", "S", "S"],
    [],
  );

  async function capturePunch(needLocation: boolean, needSelfie: boolean) {
    const punch: { latitude?: number; longitude?: number; selfie?: string } = {};
    if (needLocation) {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) reject(new Error("This browser cannot share location."));
        else navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error("Allow location to clock in.")), { enableHighAccuracy: true, timeout: 8000 });
      });
      punch.latitude = position.coords.latitude;
      punch.longitude = position.coords.longitude;
    }
    if (needSelfie) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        const video = document.createElement("video");
        video.srcObject = stream;
        video.muted = true;
        await video.play();
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        const canvas = document.createElement("canvas");
        canvas.width = 240;
        canvas.height = 180;
        canvas.getContext("2d")?.drawImage(video, 0, 0, 240, 180);
        stream.getTracks().forEach((track) => track.stop());
        punch.selfie = canvas.toDataURL("image/jpeg", 0.6);
      } catch {
        throw new Error("Allow the camera so a selfie can be taken.");
      }
    }
    return punch;
  }

  async function runAction(action: "clock_in" | "clock_out" | "wfh" | "onduty") {
    setBusy(true);
    setNotice(null);
    try {
      const policy = data?.meta.policy;
      const remote = action === "wfh" || action === "onduty" || data?.clock.mode === "wfh" || data?.clock.mode === "onduty";
      const punch = await capturePunch(Boolean(policy?.requireGeofence) && !remote, Boolean(policy?.requireSelfie ?? true));
      const response = await apiFetch<AttendancePayload>("/api/attendance", {
        method: "POST",
        body: JSON.stringify({ action, ...punch }),
      });
      setData(response);
      setNotice(response.message ?? "Attendance updated.");
      refreshNotifications();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not update attendance.");
    } finally {
      setBusy(false);
    }
  }

  async function submitRequest(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<AttendancePayload>("/api/attendance", {
        method: "POST",
        body: JSON.stringify({ action: "request", ...requestForm }),
      });
      setData(response);
      setRequestForm((current) => ({ ...current, note: "" }));
      setView("requests");
      setNotice(response.message ?? "Attendance request submitted.");
      refreshNotifications();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not submit request.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(requestId: string, decision: "approved" | "rejected") {
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<AttendancePayload>("/api/attendance", {
        method: "PATCH",
        body: JSON.stringify({
          requestId,
          decision,
          comment: comments[requestId] ?? "",
        }),
      });
      setData(response);
      setNotice(response.message ?? "Request updated.");
      refreshNotifications();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update request.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading attendance…" />;
  if (error || !data?.data?.days || !data.meta) {
    return <ErrorState message={error ?? "Could not load attendance."} onRetry={load} />;
  }

  const today = data.data.days.find((day) => day.date === data.meta.asOf);
  const weekDays = data.meta.week?.length
    ? data.meta.week
    : data.data.days.filter((day) => day.date === data.meta.asOf);
  const clockedIn = Boolean(data.clock?.checkIn && !data.clock?.checkOut);

  return (
    <WorkspacePage
      title="Attendance"
      description="Clock in, mark remote days, review the log, and raise attendance requests."
      hero={{
        variant: "attendance",
        badge: "Time desk",
        kicker: "Today",
        title: "Stay clocked and covered",
        description: "Punch office or remote days, review the log, and raise missing-punch requests.",
        stats: [
          { label: "Present", value: data.meta.stats.presentDays },
          { label: "Late", value: data.meta.stats.lateDays },
          {
            label: "Requests",
            value: data.requests.filter((row) => row.status === "pending").length,
          },
        ],
      }}
    >
      {notice ? (
        <p className="mb-4 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:bg-orange-950/60 dark:text-orange-100">
          {notice}
        </p>
      ) : null}

      <div className="grid items-stretch gap-4 xl:grid-cols-3">
        <section className={card}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Attendance stats</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">{data.meta.monthLabel}</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Mini label="Avg hrs / day" value={data.meta.stats.avgHours.toFixed(1)} />
            <Mini label="On time arrival" value={`${data.meta.stats.onTimeArrival}%`} />
            <Mini label="Present days" value={String(data.meta.stats.presentDays)} />
            <Mini label="Late marks" value={String(data.meta.stats.lateDays)} />
          </div>
        </section>

        <section className={card}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Timings</h3>
          <div className="mt-3 flex justify-between gap-1">
            {weekLabels.map((label, index) => {
              const day = weekDays[index];
              const active = day?.date === data.meta.asOf;
              return (
                <div key={`${label}-${index}`} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
                  <span
                    className={
                      active
                        ? "flex h-8 w-8 items-center justify-center rounded-full bg-orange-800 text-xs font-semibold text-white dark:bg-orange-700"
                        : "flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }
                  >
                    {day ? Number(day.date.slice(8, 10)) : "·"}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">
            Today · {today?.shift ?? data.data.shift}
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-2 rounded-full bg-orange-700"
              style={{
                width: `${Math.min(100, ((today?.workHours ?? (clockedIn ? 4 : 0)) / 9) * 100)}%`,
              }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {formatClock(data.clock.checkIn ?? today?.checkIn, hour24) ?? "—"} –{" "}
              {formatClock(data.clock.checkOut ?? today?.checkOut, hour24) ?? "—"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Coffee className="h-3.5 w-3.5" /> Break 0h
            </span>
          </div>
        </section>

        <section className={card}>
          <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {formatClock(now, hour24) ?? now}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {new Intl.DateTimeFormat("en-IN", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            }).format(new Date(`${data.meta.asOf}T12:00:00`))}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ActionButton
              icon={<Globe2 className="h-4 w-4" />}
              label={clockedIn ? "Web clock-out" : "Web clock-in"}
              disabled={busy}
              onClick={() => void runAction(clockedIn ? "clock_out" : "clock_in")}
            />
            <ActionButton
              icon={<Home className="h-4 w-4" />}
              label="Work from home"
              disabled={busy}
              onClick={() => void runAction("wfh")}
            />
            <ActionButton
              icon={<Briefcase className="h-4 w-4" />}
              label="On duty"
              disabled={busy}
              onClick={() => void runAction("onduty")}
            />
            <ActionButton
              icon={<FileText className="h-4 w-4" />}
              label="Attendance policy"
              disabled={false}
              onClick={() =>
                setNotice(
                  "Office clock-in needs a selfie and a location inside the company geofence. Work from home skips the geofence. Overtime after your shift can be approved on Workplace.",
                )
              }
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-3 w-full"
            disabled={busy}
            onClick={() => {
              if (!navigator.geolocation) {
                setNotice("This browser cannot share location.");
                return;
              }
              navigator.geolocation.getCurrentPosition(
                (position) => {
                  void apiFetch("/api/workplace", {
                    method: "POST",
                    body: JSON.stringify({
                      action: "field_ping",
                      latitude: position.coords.latitude,
                      longitude: position.coords.longitude,
                    }),
                  })
                    .then(() => setNotice("Field location saved."))
                    .catch((err) => setNotice(err instanceof ApiRequestError ? err.message : "Could not save the field location."));
                },
                () => setNotice("Allow location to share the field ping."),
              );
            }}
          >
            Share field location
          </Button>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Mode: {data.clock.mode === "wfh" ? "Work from home" : data.clock.mode === "onduty" ? "On duty" : "Office"}
            {data.clock.checkIn ? ` · In ${formatClock(data.clock.checkIn, hour24)}` : ""}
            {data.clock.checkOut ? ` · Out ${formatClock(data.clock.checkOut, hour24)}` : ""}
          </p>
          {data.meta.evidence?.length ? (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Last punch {data.meta.evidence[0].action.replace("_", " ")}
              {data.meta.evidence[0].distanceMeters != null ? ` · ${data.meta.evidence[0].distanceMeters} m from office` : ""}
              {data.meta.evidence[0].selfie ? " · selfie saved" : ""}
            </p>
          ) : null}
        </section>
      </div>

      <section className={`mt-4 ${card}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <TabButton active={view === "log"} onClick={() => setView("log")}>
              <List className="h-3.5 w-3.5" /> Attendance log
            </TabButton>
            <TabButton active={view === "calendar"} onClick={() => setView("calendar")}>
              <CalendarDays className="h-3.5 w-3.5" /> Calendar
            </TabButton>
            <TabButton active={view === "requests"} onClick={() => setView("requests")}>
              <Clock3 className="h-3.5 w-3.5" /> Attendance requests
            </TabButton>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={hour24}
              onChange={(event) => setHour24(event.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600"
            />
            24 hour format
          </label>
        </div>

        {view === "log" ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Visual</th>
                    <th className="px-4 py-3 font-medium">Effective hours</th>
                    <th className="px-4 py-3 font-medium">Arrival</th>
                    <th className="px-4 py-3 font-medium">Out</th>
                    <th className="px-4 py-3 font-medium">Late</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.days.map((day) => (
                    <tr
                      key={day.date}
                      className="border-t border-slate-100 dark:border-slate-800"
                    >
                      <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                        {formatDate(day.date)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            day.status === "present"
                              ? "success"
                              : day.status === "leave" || day.status === "half_day"
                                ? "warning"
                                : day.status === "absent"
                                  ? "danger"
                                  : "secondary"
                          }
                        >
                          {day.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-2 rounded-full bg-orange-700"
                            style={{
                              width: `${Math.min(100, ((day.workHours ?? 0) / 9) * 100)}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {day.workHours != null ? `${day.workHours.toFixed(1)} h` : "No time entries"}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {formatClock(day.checkIn, hour24) ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {formatClock(day.checkOut, hour24) ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {day.lateMinutes > 0 ? `${day.lateMinutes} min` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {view === "calendar" ? (
          <div className="mt-4 grid grid-cols-7 gap-2">
            {data.data.days.map((day) => (
              <div
                key={day.date}
                className="rounded-xl border border-slate-200 px-2 py-3 text-center dark:border-slate-800"
              >
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{day.date.slice(8)}</p>
                <p className="mt-1 text-xs font-medium capitalize text-slate-800 dark:text-slate-100">
                  {day.status.replace("_", " ")}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {day.workHours != null ? `${day.workHours.toFixed(1)}h` : "—"}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {view === "requests" ? (
          <div className="mt-4 grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
            <form onSubmit={submitRequest} className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Raise a request</h4>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={requestForm.date}
                  onChange={(event) => setRequestForm({ ...requestForm, date: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <select
                  value={requestForm.kind}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      kind: event.target.value as AttendanceRequest["kind"],
                    })
                  }
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="missing_punch">Missing punch</option>
                  <option value="regularization">Regularization</option>
                  <option value="work_from_home">Work from home</option>
                  <option value="on_duty">On duty</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>In</Label>
                  <Input
                    value={requestForm.requestedIn}
                    onChange={(event) =>
                      setRequestForm({ ...requestForm, requestedIn: event.target.value })
                    }
                    placeholder="09:30"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Out</Label>
                  <Input
                    value={requestForm.requestedOut}
                    onChange={(event) =>
                      setRequestForm({ ...requestForm, requestedOut: event.target.value })
                    }
                    placeholder="18:30"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Note</Label>
                <textarea
                  value={requestForm.note}
                  onChange={(event) => setRequestForm({ ...requestForm, note: event.target.value })}
                  rows={3}
                  required
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="Why should this day be updated?"
                />
              </div>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Submitting…" : "Submit request"}
              </Button>
            </form>

            <div className="space-y-3">
              {data.requests.length === 0 ? (
                <EmptyState
                  title="No attendance requests"
                  description="Raise a missing punch or regularization request when a day needs fixing."
                />
              ) : (
                data.requests.map((item) => (
                  <article key={item.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.employeeName}
                      </h4>
                      <Badge
                        variant={
                          item.status === "approved"
                            ? "success"
                            : item.status === "rejected"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm capitalize text-slate-600 dark:text-slate-400">
                      {item.kind.replace(/_/g, " ")} · {formatDate(item.date)}
                    </p>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{item.note}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.requestedIn ?? "—"} – {item.requestedOut ?? "—"}
                      {item.approverComment ? ` · ${item.approverComment}` : ""}
                    </p>
                    {item.status === "pending" &&
                    data.meta.canApprove &&
                    item.employeeId !== data.meta.viewerEmployeeId ? (
                      <div className="mt-3 space-y-2">
                        <Input
                          value={comments[item.id] ?? ""}
                          onChange={(event) =>
                            setComments((current) => ({ ...current, [item.id]: event.target.value }))
                          }
                          placeholder="Optional comment for approval"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" disabled={busy} onClick={() => void decide(item.id, "approved")}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busy}
                            onClick={() => void decide(item.id, "rejected")}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ) : item.status === "pending" ? (
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Waiting for approval.</p>
                    ) : null}
                  </article>
                ))
              )}
            </div>
          </div>
        ) : null}
      </section>
    </WorkspacePage>
  );
}

function formatClock(value: string | null | undefined, hour24: boolean) {
  if (!value) return null;
  if (hour24 || value.length !== 5) return value;
  const hour = Number(value.slice(0, 2));
  const minute = value.slice(3, 5);
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 || 12;
  return `${twelve}:${minute} ${suffix}`;
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
      <p className="text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
    >
      <span className="text-orange-800 dark:text-orange-300">{icon}</span>
      {label}
    </button>
  );
}

function TabButton({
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
          : "inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
      }
    >
      {children}
    </button>
  );
}
