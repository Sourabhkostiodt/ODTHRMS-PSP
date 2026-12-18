import { NextResponse } from "next/server";
import { ensureDatabase, schedulePersist } from "@/lib/db-sync";
import { getSessionUser } from "@/lib/session";
import type { AuthUser } from "@/lib/types";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  schedulePersist();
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
  ensureDatabase();
  const user = await getSessionUser();
  if (!user) {
    return {
      error: jsonError(401, "UNAUTHORIZED", "Sign in to continue."),
    };
  }
  return { user };
}

export function simulateLatency(ms = 120) {
  ensureDatabase();
  return new Promise((resolve) => setTimeout(resolve, ms));
}