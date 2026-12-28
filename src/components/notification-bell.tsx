"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CalendarRange,
  CheckCheck,
  CircleDollarSign,
  ClipboardList,
  Palmtree,
  Ticket,
  UserRoundCheck,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch, ApiRequestError, NOTIFICATIONS_REFRESH_EVENT } from "@/lib/client-api";
import {
  notificationKindLabel,
  type AppNotification,
  type NotificationKind,
} from "@/lib/notifications";
import { cn } from "@/lib/utils";

type NotificationsResponse = {
  data: AppNotification[];
  meta: { unreadCount: number; total: number };
};

function kindIcon(kind: NotificationKind) {
  switch (kind) {
    case "leave_approval":
      return UserRoundCheck;
    case "leave_decision":
    case "leave_upcoming":
    case "on_leave":
      return Palmtree;
    case "attendance":
      return ClipboardList;
    case "payroll":
      return CircleDollarSign;
    case "ticket":
      return Ticket;
    case "system":
      return CalendarRange;
    default:
      return Bell;
  }
}

function timeLabel(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<NotificationsResponse>("/api/notifications");
      setItems(response.data);
      setUnreadCount(response.meta.unreadCount);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 12_000);
    const onRefresh = () => {
      void load();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener(NOTIFICATIONS_REFRESH_EVENT, onRefresh);
    window.addEventListener("focus", onRefresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_REFRESH_EVENT, onRefresh);
      window.removeEventListener("focus", onRefresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function markAll() {
    try {
      const response = await apiFetch<NotificationsResponse>("/api/notifications", {
        method: "PATCH",
        body: JSON.stringify({ markAll: true }),
      });
      setItems(response.data);
      setUnreadCount(response.meta.unreadCount);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not update notifications.");
    }
  }

  async function markOne(id: string) {
    try {
      const response = await apiFetch<NotificationsResponse>("/api/notifications", {
        method: "PATCH",
        body: JSON.stringify({ notificationId: id }),
      });
      setItems(response.data);
      setUnreadCount(response.meta.unreadCount);
    } catch {
      // Non-blocking — navigation still works.
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={unreadCount ? `${unreadCount} unread notifications` : "Notifications"}
          className={cn(
            "relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition",
            "hover:bg-white hover:text-orange-800",
            "dark:text-slate-300 dark:hover:bg-neutral-800 dark:hover:text-orange-300",
          )}
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-semibold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[22rem] p-0 sm:w-[24rem]">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-700">
          <DropdownMenuLabel className="p-0 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Notifications
            {unreadCount > 0 ? (
              <span className="ml-2 rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold text-orange-800 dark:bg-orange-950/70 dark:text-orange-200">
                {unreadCount} new
              </span>
            ) : null}
          </DropdownMenuLabel>
          <button
            type="button"
            onClick={() => void markAll()}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-orange-800 transition hover:bg-orange-50 disabled:opacity-40 dark:text-orange-300 dark:hover:bg-orange-950/40"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        </div>

        <div className="max-h-[24rem] overflow-y-auto p-1.5">
          {loading && items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">Loading…</p>
          ) : null}
          {error ? (
            <p className="px-3 py-4 text-center text-sm text-rose-600 dark:text-rose-300">{error}</p>
          ) : null}
          {!loading && !error && items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              You are all caught up — no notifications.
            </p>
          ) : null}

          {items.map((item) => {
            const Icon = kindIcon(item.kind);
            return (
              <DropdownMenuItem
                key={item.id}
                asChild
                className={cn(
                  "items-start gap-3 rounded-xl px-2.5 py-2.5",
                  item.unread && "bg-orange-50/70 dark:bg-orange-950/25",
                )}
              >
                <Link
                  href={item.href}
                  onClick={() => {
                    if (item.unread) void markOne(item.id);
                    setOpen(false);
                  }}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      item.unread
                        ? "bg-orange-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </span>
                      {item.unread ? (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                      ) : null}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {item.body}
                    </span>
                    <span className="mt-1 flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                      <span>{notificationKindLabel(item.kind)}</span>
                      <span>·</span>
                      <span className="normal-case tracking-normal">{timeLabel(item.createdAt)}</span>
                    </span>
                  </span>
                </Link>
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
