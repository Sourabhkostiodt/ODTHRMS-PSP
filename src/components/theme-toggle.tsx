"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { cn } from "@/lib/utils";

export type ThemeMode = "light" | "dark";

const ACTIVE_USER_KEY = "hrms-theme-user";
const GUEST_KEY = "hrms-theme-guest";
const LEGACY_KEY = "Orange Star-theme";

function userThemeKey(userId: string) {
  return `hrms-theme:${userId}`;
}

function isThemeMode(value: string | null): value is ThemeMode {
  return value === "light" || value === "dark";
}

function systemTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function paintTheme(theme: ThemeMode) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  window.dispatchEvent(new CustomEvent("odt-theme", { detail: theme }));
}

export function readTheme(): ThemeMode {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function readStoredTheme(userId: string | null): ThemeMode | null {
  try {
    const stored = userId
      ? localStorage.getItem(userThemeKey(userId))
      : localStorage.getItem(GUEST_KEY);
    return isThemeMode(stored) ? stored : null;
  } catch {
    return null;
  }
}

function writeStoredTheme(userId: string | null, theme: ThemeMode) {
  try {
    localStorage.removeItem(LEGACY_KEY);
    if (userId) localStorage.setItem(userThemeKey(userId), theme);
    else localStorage.setItem(GUEST_KEY, theme);
  } catch {
    /* storage may be unavailable */
  }
}

/** Remember which login owns the next page load, then paint that person's cached mode. */
export function prepareThemeUser(userId: string) {
  try {
    localStorage.setItem(ACTIVE_USER_KEY, userId);
  } catch {
    /* storage may be unavailable */
  }
  paintTheme(readStoredTheme(userId) ?? systemTheme());
}

/** Drop the signed-in pointer so the next person does not inherit this mode. */
export function clearThemeUser() {
  try {
    localStorage.removeItem(ACTIVE_USER_KEY);
  } catch {
    /* storage may be unavailable */
  }
  paintTheme(readStoredTheme(null) ?? systemTheme());
}

export function applyTheme(theme: ThemeMode, userId?: string | null) {
  const owner = userId === undefined ? currentThemeUser() : userId;
  writeStoredTheme(owner, theme);
  paintTheme(theme);
}

function currentThemeUser(): string | null {
  try {
    return localStorage.getItem(ACTIVE_USER_KEY);
  } catch {
    return null;
  }
}

/** Load this account's saved mode. Another user's choice is left untouched. */
export async function activateUserTheme(userId: string) {
  prepareThemeUser(userId);
  try {
    const response = await apiFetch<{ data: { userId: string; theme: ThemeMode | null } }>("/api/theme");
    if (response.data.userId !== userId) return;
    if (response.data.theme) {
      applyTheme(response.data.theme, userId);
      return;
    }
    const cached = readStoredTheme(userId);
    if (cached) {
      applyTheme(cached, userId);
      await apiFetch("/api/theme", {
        method: "PATCH",
        body: JSON.stringify({ theme: cached }),
      });
    }
  } catch {
    /* keep the cached or system mode if the preference cannot be loaded */
  }
}

async function saveUserTheme(theme: ThemeMode) {
  try {
    await apiFetch("/api/theme", {
      method: "PATCH",
      body: JSON.stringify({ theme }),
    });
  } catch {
    /* the local copy for this account is already updated */
  }
}

/** Live theme mode for pages that need JS-driven palette swaps. */
export function useThemeMode(): ThemeMode {
  const [theme, setTheme] = useState<ThemeMode>("light");

  useEffect(() => {
    setTheme(readTheme());
    const onCustom = (event: Event) => {
      const next = (event as CustomEvent<ThemeMode>).detail;
      if (next === "light" || next === "dark") setTheme(next);
      else setTheme(readTheme());
    };
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    window.addEventListener("odt-theme", onCustom);
    return () => {
      observer.disconnect();
      window.removeEventListener("odt-theme", onCustom);
    };
  }, []);

  return theme;
}

/** Compact single-button theme switcher. Pass userId when someone is signed in. */
export function ThemeToggle({
  className,
  userId,
}: {
  className?: string;
  userId?: string;
}) {
  const [theme, setTheme] = useState<ThemeMode | null>(null);

  useEffect(() => {
    setTheme(readTheme());
    const onCustom = () => setTheme(readTheme());
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    window.addEventListener("odt-theme", onCustom);
    return () => {
      observer.disconnect();
      window.removeEventListener("odt-theme", onCustom);
    };
  }, []);

  function toggle() {
    const current = theme ?? readTheme();
    const next: ThemeMode = current === "dark" ? "light" : "dark";
    const owner = userId ?? null;
    applyTheme(next, owner);
    setTheme(next);
    if (owner) void saveUserTheme(next);
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      aria-label={theme == null ? "Switch theme" : isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggle}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition",
        "hover:bg-white hover:text-orange-800",
        "dark:text-slate-300 dark:hover:bg-neutral-800 dark:hover:text-orange-300",
        className,
      )}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
