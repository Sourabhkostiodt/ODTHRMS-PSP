"use client";

import { createContext, useContext, useEffect } from "react";
import { clearThemeUser } from "@/components/theme-toggle";
import { apiFetch, ApiRequestError, SESSION_CHANGE_KEY } from "@/lib/client-api";
import type { AuthUser } from "@/lib/types";

const SessionUserContext = createContext<AuthUser | null>(null);

export function useSessionUser() {
  const user = useContext(SessionUserContext);
  if (!user) throw new Error("useSessionUser must be used inside AppShell.");
  return user;
}

/** Reload this tab when the signed-in account changes somewhere else. */
export function SessionUserProvider({
  user,
  children,
}: {
  readonly user: AuthUser;
  readonly children: React.ReactNode;
}) {
  useEffect(() => {
    let checking = false;
    const check = async () => {
      if (checking || document.visibilityState === "hidden") return;
      checking = true;
      try {
        const me = await apiFetch<{ user: AuthUser }>("/api/auth/me");
        if (me.user.id !== user.id || me.user.employeeId !== user.employeeId) {
          window.location.reload();
        }
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          clearThemeUser();
          window.location.replace("/login");
        }
      } finally {
        checking = false;
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_CHANGE_KEY) window.location.reload();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void check();
    };
    const onVisible = () => void check();

    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user.id, user.employeeId]);

  return <SessionUserContext.Provider value={user}>{children}</SessionUserContext.Provider>;
}
