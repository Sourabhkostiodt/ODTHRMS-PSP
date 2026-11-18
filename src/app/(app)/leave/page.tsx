"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type { LeaveBalance, LeaveRequest } from "@/lib/types";

export default function LeavePage() {
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [scope, setScope] = useState<"team" | "mine">("team");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<{
        balances: LeaveBalance[];
        requests: LeaveRequest[];
      }>(`/api/leave?scope=${scope}`);
      setBalances(response.balances);
      setRequests(response.requests);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to load leave data.",
      );
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Leave"
        description="Track balances and review time-off requests across the team."
        action={
          <div className="flex gap-2">
            <Button
              variant={scope === "team" ? "default" : "outline"}
              size="sm"
              onClick={() => setScope("team")}
            >
              Team
            </Button>
            <Button
              variant={scope === "mine" ? "default" : "outline"}
              size="sm"
              onClick={() => setScope("mine")}
            >
              My requests
            </Button>
          </div>
        }
      />

      {loading ? <LoadingState label="Loading leave…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}

      {!loading && !error ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {balances.map((balance) => (
              <div
                key={balance.type}
                className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-soft"
              >
                <p className="text-sm font-medium text-slate-500">
                  {balance.type}
                </p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">
                  {balance.remaining}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {balance.used} used of {balance.entitled}
                </p>
              </div>
            ))}
          </div>

          <section className="mt-8">
            <h3 className="mb-3 text-base font-semibold text-slate-900">
              Requests
            </h3>
            {requests.length === 0 ? (
              <EmptyState
                title="No leave requests here"
                description="Switch scope or check back when someone submits time off."
              />
            ) : (
              <div className="space-y-3">
                {requests.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-soft md:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-slate-900">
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
                        <p className="mt-1 text-sm capitalize text-slate-600">
                          {item.type} leave · {item.days} day
                          {item.days === 1 ? "" : "s"}
                        </p>
                        <p className="mt-2 text-sm text-slate-700">
                          {item.reason}
                        </p>
                      </div>
                      <div className="text-sm text-slate-600 sm:text-right">
                        <p>
                          {formatDate(item.from)}
                          {item.from !== item.to
                            ? ` → ${formatDate(item.to)}`
                            : ""}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Submitted {formatDate(item.submittedAt)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}