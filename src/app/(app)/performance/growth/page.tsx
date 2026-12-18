"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus, Trophy } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { cn, formatDate } from "@/lib/utils";
import type { GrowthPlan, LearningAchievement } from "@/lib/performance";

type Payload = {
  role: string;
  viewerName: string;
  data: {
    active: GrowthPlan[];
    completed: GrowthPlan[];
    achievements: LearningAchievement[];
  };
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900";

export default function GrowthPage() {
  const [tab, setTab] = useState<"active" | "completed">("active");
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});
  const [openPlans, setOpenPlans] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<Payload>("/api/performance?section=growth");
      setData(response);
      const open: Record<string, boolean> = {};
      [...response.data.active, ...response.data.completed].forEach((plan) => {
        open[plan.id] = true;
      });
      setOpenPlans(open);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load growth plans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createPlan() {
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "POST",
        body: JSON.stringify({ action: "create_growth_plan" }),
      });
      setNotice("Growth plan created.");
      setTab("active");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not create plan.");
    } finally {
      setBusy(false);
    }
  }

  async function addGoal(event: FormEvent, planId: string) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch("/api/performance", {
        method: "POST",
        body: JSON.stringify({
          action: "add_growth_goal",
          planId,
          title: goalDrafts[planId] ?? "",
        }),
      });
      setGoalDrafts((current) => ({ ...current, [planId]: "" }));
      setNotice("Learning goal added.");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not add goal.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleGoal(planId: string, goalId: string) {
    setBusy(true);
    try {
      await apiFetch("/api/performance", {
        method: "PATCH",
        body: JSON.stringify({ action: "toggle_growth_goal", planId, goalId }),
      });
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update goal.");
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <LoadingState label="Loading growth plans…" />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const plans = tab === "active" ? data.data.active : data.data.completed;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          Growth Plans · My growth plans
        </p>
        <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
          My growth plans
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Chart your professional growth path. Set goals, acquire new skills, and track your progress.
        </p>
      </div>

      {notice ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab("active")}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em]",
                  tab === "active"
                    ? "bg-orange-800 text-white dark:bg-orange-700"
                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800",
                )}
              >
                Active ({data.data.active.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("completed")}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em]",
                  tab === "completed"
                    ? "bg-orange-800 text-white dark:bg-orange-700"
                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800",
                )}
              >
                Completed ({data.data.completed.length})
              </button>
            </div>
            <Button onClick={() => void createPlan()} disabled={busy}>
              <Plus className="h-4 w-4" />
              Create new plan
            </Button>
          </div>

          {plans.length === 0 ? (
            <div className={`${card} py-14 text-center`}>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No {tab} growth plans yet
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Create a plan to start tracking learning goals.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {plans.map((plan) => (
                <li key={plan.id} className={card}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 text-left"
                    onClick={() =>
                      setOpenPlans((current) => ({ ...current, [plan.id]: !current[plan.id] }))
                    }
                  >
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {plan.title}
                      </h4>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {plan.period} · {plan.employeeName}
                      </p>
                    </div>
                    <Badge variant={plan.status === "active" ? "default" : "success"}>
                      {plan.status}
                    </Badge>
                  </button>

                  {openPlans[plan.id] ? (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <ul className="space-y-2">
                        {plan.goals.map((goal) => (
                          <li key={goal.id} className="flex items-center justify-between gap-3">
                            <span
                              className={cn(
                                "text-sm",
                                goal.done
                                  ? "text-slate-400 dark:text-slate-500 line-through"
                                  : "text-slate-800 dark:text-slate-100",
                              )}
                            >
                              {goal.title}
                            </span>
                            {plan.status === "active" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void toggleGoal(plan.id, goal.id)}
                              >
                                {goal.done ? "Undo" : "Complete"}
                              </Button>
                            ) : null}
                          </li>
                        ))}
                        {plan.goals.length === 0 ? (
                          <li className="text-sm text-slate-500 dark:text-slate-400">
                            No learning goals yet.
                          </li>
                        ) : null}
                      </ul>

                      {plan.status === "active" ? (
                        <form
                          onSubmit={(event) => void addGoal(event, plan.id)}
                          className="flex flex-wrap gap-2"
                        >
                          <Input
                            className="min-w-[220px] flex-1"
                            value={goalDrafts[plan.id] ?? ""}
                            onChange={(event) =>
                              setGoalDrafts((current) => ({
                                ...current,
                                [plan.id]: event.target.value,
                              }))
                            }
                            placeholder="Add learning goal"
                            required
                          />
                          <Button type="submit" variant="outline" disabled={busy}>
                            <Plus className="h-4 w-4" />
                            Add learning goal
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className={card}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Learning achievements
          </p>
          {data.data.achievements.length === 0 ? (
            <div className="mt-8 text-center">
              <Trophy className="mx-auto h-10 w-10 text-amber-500/80" />
              <p className="mt-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                No achievements yet
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Complete your learning goals to track your skill improvements.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.data.achievements.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-slate-200 px-3 py-3 dark:border-slate-700"
                >
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Earned {formatDate(item.earnedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
