"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { OrgTree, type OrgCard, type OrgViewer } from "@/components/org-tree";
import { Network } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { isAdminRole } from "@/lib/roles";
import { fullName } from "@/lib/utils";
import type { EmployeeRecord } from "@/lib/types";

type ChartResponse = {
  roots: OrgCard[];
  viewer: OrgViewer;
  message?: string;
};

function countPeople(nodes: OrgCard[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countPeople(node.reports), 0);
}

function findNode(nodes: OrgCard[], id: string): OrgCard | null {
  for (const node of nodes) {
    if (node.employee.id === id) return node;
    const nested = findNode(node.reports, id);
    if (nested) return nested;
  }
  return null;
}

function flatten(nodes: OrgCard[], list: EmployeeRecord[] = []) {
  for (const node of nodes) {
    list.push(node.employee);
    flatten(node.reports, list);
  }
  return list;
}

export default function OrgPage() {
  const [roots, setRoots] = useState<OrgCard[]>([]);
  const [viewer, setViewer] = useState<OrgViewer | null>(null);
  const [scope, setScope] = useState<"company" | "mine">("company");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    designation: "",
    department: "",
    managerId: "",
  });

  const applyChart = useCallback((response: ChartResponse) => {
    setRoots(response.roots);
    setViewer(response.viewer);
    setForm((current) => ({
      ...current,
      managerId: current.managerId || response.viewer.employeeId,
    }));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<ChartResponse>("/api/org");
      applyChart(response);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load org chart.");
    } finally {
      setLoading(false);
    }
  }, [applyChart]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!viewer) return;
    // Managers start on their team slice; employees/viewers start on company leaders.
    setScope(viewer.canEdit && !isAdminRole(viewer.role, viewer.roles) ? "mine" : "company");
  }, [viewer?.employeeId, viewer?.canEdit, viewer?.role]);

  const people = useMemo(() => flatten(roots), [roots]);
  const mine = viewer ? findNode(roots, viewer.employeeId) : null;
  const canEdit = Boolean(viewer?.canEdit);
  const isAdmin = viewer ? isAdminRole(viewer.role, viewer.roles) : false;
  const myChart = useMemo(() => {
    if (!viewer || !mine) return [];
    if (mine.reports.length > 0 || !mine.employee.managerId) return [mine];
    const managerNode = findNode(roots, mine.employee.managerId);
    return managerNode ? [managerNode] : [mine];
  }, [viewer, mine, roots]);
  const visible = scope === "mine" ? myChart : roots;
  const reportOptions =
    viewer && isAdmin
      ? people
      : mine
        ? flatten(mine.reports.length ? [mine] : myChart)
        : [];

  useEffect(() => {
    if (loading || !viewer) return;
    const timer = window.setTimeout(() => {
      document.getElementById("org-you")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loading, viewer, scope, visible]);

  async function move(employeeId: string, managerId: string | null) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<ChartResponse>("/api/org", {
        method: "PATCH",
        body: JSON.stringify({ employeeId, managerId }),
      });
      applyChart(response);
      setNotice({ text: response.message ?? "Reporting line updated.", tone: "ok" });
    } catch (err) {
      setNotice({
        text: err instanceof ApiRequestError ? err.message : "Could not move that person.",
        tone: "err",
      });
    } finally {
      setBusy(false);
    }
  }

  async function addPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<ChartResponse>("/api/org", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          managerId: form.managerId || null,
        }),
      });
      applyChart(response);
      setForm({
        firstName: "",
        lastName: "",
        designation: "",
        department: "",
        managerId: response.viewer.employeeId,
      });
      setAdding(false);
      setScope("mine");
      setNotice({ text: response.message ?? "Person added to your chart.", tone: "ok" });
    } catch (err) {
      setNotice({
        text: err instanceof ApiRequestError ? err.message : "Could not add that person.",
        tone: "err",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Organisation"
        title="Organisation chart"
        description={
          canEdit
            ? "See teams and leaders. Drag a person onto a manager to change reporting, or add someone under your team."
            : "See teams, managers, and leaders across Orange Data Tech. Your card is marked You."
        }
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Org chart" },
        ]}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={scope === "company" ? "default" : "outline"}
              onClick={() => setScope("company")}
            >
              Company
            </Button>
            <Button
              size="sm"
              variant={scope === "mine" ? "default" : "outline"}
              onClick={() => setScope("mine")}
            >
              My chart
            </Button>
            {canEdit ? (
              <Button
                size="sm"
                variant={adding ? "secondary" : "outline"}
                onClick={() => setAdding((open) => !open)}
              >
                {adding ? "Close" : "Add person"}
              </Button>
            ) : null}
          </div>
        }
      />

      <FeatureHero
        variant="org"
        badge="Structure"
        badgeIcon={Network}
        kicker="Reporting lines"
        title="See teams, managers, and leaders"
        description={
          canEdit
            ? "Drag a person onto a manager to change reporting, or add someone under your team."
            : "Browse the company tree. Your card is marked You."
        }
        stats={[
          { label: "Scope", value: scope === "mine" ? "Mine" : "Company" },
          { label: "Edit", value: canEdit ? "On" : "View" },
          { label: "People", value: countPeople(roots) },
        ]}
      />

      {loading ? <LoadingState label="Loading org chart…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}

      {!loading && !error && viewer ? (
        <section className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900/80">
          <p className="mb-3 px-2 text-sm text-slate-600 dark:text-slate-400">
            {countPeople(visible)} people
            {scope === "mine" ? " in your chart" : " in the company"}. Your card is marked
            You.
            {canEdit
              ? isAdmin
                ? " Drag the handle onto another card to rearrange the whole company."
                : " Drag the handle onto another card to rearrange people under your own team."
              : " Browse up to leaders and across peers to understand how the team is structured."}
          </p>

          {notice ? (
            <p
              className={
                notice.tone === "ok"
                  ? "mx-2 mb-3 rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:bg-orange-950/70 dark:text-orange-100"
                  : "mx-2 mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              }
            >
              {notice.text}
            </p>
          ) : null}

          {adding && canEdit ? (
            <form
              onSubmit={addPerson}
              className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50 md:grid-cols-2 xl:grid-cols-6"
            >
              <Field label="First name">
                <Input
                  value={form.firstName}
                  onChange={(event) => setForm({ ...form, firstName: event.target.value })}
                  required
                />
              </Field>
              <Field label="Last name">
                <Input
                  value={form.lastName}
                  onChange={(event) => setForm({ ...form, lastName: event.target.value })}
                  required
                />
              </Field>
              <Field label="Role">
                <Input
                  value={form.designation}
                  onChange={(event) => setForm({ ...form, designation: event.target.value })}
                  placeholder="Software Engineer"
                  required
                />
              </Field>
              <Field label="Department">
                <Input
                  value={form.department}
                  onChange={(event) => setForm({ ...form, department: event.target.value })}
                  placeholder="Engineering"
                  required
                />
              </Field>
              <Field label="Reports to">
                <select
                  value={form.managerId}
                  onChange={(event) => setForm({ ...form, managerId: event.target.value })}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {isAdmin ? <option value="">Top of chart</option> : null}
                  {reportOptions.map((person) => (
                    <option key={person.id} value={person.id}>
                      {fullName(person)} · {person.designation}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Saving…" : "Add to chart"}
                </Button>
              </div>
            </form>
          ) : null}

          {visible.length === 0 ? (
            <p className="px-2 py-8 text-sm text-slate-600 dark:text-slate-400">
              Your chart is empty. Switch to Company, or add a person who reports to you.
            </p>
          ) : (
            <OrgTree
              roots={visible}
              viewer={viewer}
              busy={busy}
              allowRootDrop={canEdit && isAdmin && scope === "company"}
              onMove={move}
            />
          )}
        </section>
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
