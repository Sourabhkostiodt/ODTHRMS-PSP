import type { ApiError } from "@/lib/types";

export class ApiRequestError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const NOTIFICATIONS_REFRESH_EVENT = "hrms:notifications-refresh";

/** Ask the header bell to reload after leave, attendance, or module actions. */
export function refreshNotifications() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(NOTIFICATIONS_REFRESH_EVENT));
}

export const SESSION_CHANGE_KEY = "hrms:session-change";

/**
 * Switch pages with a full load after sign-in or sign-out, so no data or cached
 * routes from the previous account survive. Other open tabs are told to reload.
 */
export function switchSession(path: string) {
  try {
    localStorage.setItem(SESSION_CHANGE_KEY, `${Date.now()}-${Math.random()}`);
  } catch {
    /* storage may be unavailable */
  }
  const target = new URL(path, window.location.origin);
  window.location.replace(
    target.origin === window.location.origin ? `${target.pathname}${target.search}${target.hash}` : "/",
  );
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as
    | T
    | ApiError
    | null;

  if (!response.ok) {
    const errorPayload = payload as ApiError | null;
    throw new ApiRequestError(
      response.status,
      errorPayload?.error?.code ?? "REQUEST_FAILED",
      errorPayload?.error?.message ?? "Something went wrong. Try again.",
    );
  }

  return payload as T;
}
