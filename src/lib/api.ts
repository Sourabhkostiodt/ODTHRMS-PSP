import { NextResponse } from "next/server";
import { ensureDatabase, schedulePersist } from "@/lib/db-sync";
import { getPlatformSettings } from "@/lib/platform";
import { isSuperAdminRole } from "@/lib/roles";
import { getSessionUser } from "@/lib/session";
import type { AuthUser } from "@/lib/types";

export async function jsonOk<T>(data: T, init?: ResponseInit) {
  await schedulePersist();
  return NextResponse.json(data, init);
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  init?: ResponseInit,
) {
  return NextResponse.json(
    { error: { code, message } },
    { status, ...init },
  );
}

export async function requireUser(): Promise<
  { user: AuthUser; error?: undefined } | { user?: undefined; error: NextResponse }
> {
  await ensureDatabase();
  const user = await getSessionUser();
  if (!user) {
    return {
      error: jsonError(401, "UNAUTHORIZED", "Sign in to continue."),
    };
  }
  return { user };
}

export async function requireWritableUser(): Promise<
  { user: AuthUser; error?: undefined } | { user?: undefined; error: NextResponse }
> {
  const auth = await requireUser();
  if (auth.error) return auth;
  if (
    getPlatformSettings().maintenanceMode &&
    !isSuperAdminRole(auth.user.role, auth.user.roles)
  ) {
    return {
      error: jsonError(
        503,
        "MAINTENANCE",
        `The app is in maintenance. Try again later or write to ${getPlatformSettings().supportEmail}.`,
      ),
    };
  }
  return auth;
}

export function simulateLatency(ms = 120) {
  return ensureDatabase().then(() => new Promise((resolve) => setTimeout(resolve, ms)));
}