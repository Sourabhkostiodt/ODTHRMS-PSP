"use client";
import { isAdminRole } from "@/lib/roles";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BarChart3, Clock3, Globe2, Pencil, Plus, Tags } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { Skill } from "@/lib/performance";
import type { UserRole } from "@/lib/types";

type Payload = {
  role: string;
  roles?: UserRole[];
  viewerName: string;
  data: {
    skills: Skill[];
    teamSkills: Skill[];
    stats: {
      total: number;
      categories: number;
      averageRating: number;
      maxRating: number;
      pending: number;
    };
    categories: string[];
    catalog: string[];
  };
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900";

export default function SkillsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [filters, setFilters] = useState({
    category: "all",
    rating: "all",
    approval: "all",
    q: "",
  });
  const [form, setForm] = useState({ name: "TypeScript", category: "Engineering", rating: "2" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<Payload>("/api/performance?section=skills");
      setData(response);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load skills.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    return data.data.skills.filter((skill) => {
      if (filters.category !== "all" && skill.category !== filters.category) return false;
      if (filters.rating !== "all" && String(skill.rating) !== filters.rating) return false;
      if (filters.approval !== "all" && skill.approval !== filters.approval) return false;
      if (filters.q.trim()) {
        const haystack = `${skill.name} ${skill.category}`.toLowerCase();
        if (!haystack.includes(filters.q.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [data, filters]);

  async function assign(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "POST",
        body: JSON.stringify({
          action: "assign_skill",
          name: form.name,
          category: form.category,
          rating: Number(form.rating),
        }),
      });
      setShowAssign(false);
      setNotice("Skill assigned.");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not assign skill.");
    } finally {
      setBusy(false);
    }
  }

  async function setRating(id: string, rating: 1 | 2 | 3) {
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "PATCH",
        body: JSON.stringify({ action: "update_skill", id, rating }),
      });
      setNotice("Skill rating updated.");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update skill.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, approval: "approved" | "rejected") {
    setBusy(true);
    try {
      await apiFetch("/api/performance", {
        method: "PATCH",
        body: JSON.stringify({ action: "update_skill", id, approval }),
      });
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update approval.");
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <LoadingState label="Loading skills…" />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const stats = data.data.stats;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            My skills
          </p>
          <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">My Skills</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            View and manage your personal skills, certifications, and rating levels.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setShowAssign(true)}>
            <Pencil className="h-4 w-4" />
            Update skills
          </Button>
          <Button onClick={() => setShowAssign(true)} disabled={busy}>
            <Plus className="h-4 w-4" />
            Assign skills
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={<Tags className="h-4 w-4 text-orange-700 dark:text-orange-300" />} label="Total skills" value={String(stats.total)} />
        <Stat icon={<Globe2 className="h-4 w-4 text-sky-600 dark:text-sky-300" />} label="Total category count" value={String(stats.categories)} />
        <Stat
          icon={<BarChart3 className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />}
          label="Average rating"
          value={`${stats.averageRating}/${stats.maxRating}`}
        />
        <Stat
          icon={<Clock3 className="h-4 w-4 text-amber-600 dark:text-amber-300" />}
          label="Pending requests"
          value={String(stats.pending)}
        />
      </div>

      {notice ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {notice}
        </p>
      ) : null}

      {showAssign ? (
        <form onSubmit={assign} className={`${card} grid gap-3 md:grid-cols-4`}>
          <div className="space-y-2">
            <Label>Skill</Label>
            <select
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            >
              {data.data.catalog.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <select
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({ ...current, category: event.target.value }))
              }
            >
              {data.data.categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Rating</Label>
            <select
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={form.rating}
              onChange={(event) => setForm((current) => ({ ...current, rating: event.target.value }))}
            >
              <option value="1">1 / 3</option>
              <option value="2">2 / 3</option>
              <option value="3">3 / 3</option>
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={busy}>
              Save
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowAssign(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <div className={`${card} grid gap-2 md:grid-cols-4`}>
        <select
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          value={filters.category}
          onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
        >
          <option value="all">Category</option>
          {data.data.categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          value={filters.rating}
          onChange={(event) => setFilters((current) => ({ ...current, rating: event.target.value }))}
        >
          <option value="all">Rating</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
        </select>
        <select
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          value={filters.approval}
          onChange={(event) => setFilters((current) => ({ ...current, approval: event.target.value }))}
        >
          <option value="all">Approval status</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
        <Input
          value={filters.q}
          onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
          placeholder="Search skills"
        />
      </div>

      <div className={`${card} overflow-x-auto p-0`}>
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 dark:border-slate-800 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Skill</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Rating</th>
              <th className="px-4 py-3 font-medium">Approval</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
                  No skills match these filters.
                </td>
              </tr>
            ) : (
              rows.map((skill) => (
                <tr key={skill.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                    {skill.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{skill.category}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      {([1, 2, 3] as const).map((value) => (
                        <button
                          key={value}
                          type="button"
                          disabled={busy}
                          onClick={() => void setRating(skill.id, value)}
                          className={cn(
                            "h-7 w-7 rounded-md text-xs font-semibold",
                            skill.rating >= value
                              ? "bg-orange-700 text-white"
                              : "bg-slate-100 text-slate-500 dark:text-slate-400 dark:bg-slate-800",
                          )}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        skill.approval === "approved"
                          ? "success"
                          : skill.approval === "pending"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {skill.approval}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {skill.approval === "pending" &&
                    (isAdminRole(data.role, data.roles) ||
                    (data.roles ?? [data.role]).some((role) =>
                      ["reporting_manager", "team_lead", "department_head", "hr_head", "hr_manager"].includes(role),
                    )) ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void decide(skill.id, "approved")}>
                          Approve
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void decide(skill.id, "rejected")}>
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className={card}>
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
        {icon}
        {label}
      </div>
      <p className="mt-3 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}
