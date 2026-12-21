import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { demoAccounts } from "@/lib/data";
import { getAuthenticatedHrmsUser } from "@/lib/supabase/auth-user";
import { isSupabaseAuthConfigured } from "@/lib/supabase/server";
import type { AuthUser } from "@/lib/types";

/**
 * Local-development demo login (the original "pick a user, password = password" flow).
 *
 * Only active when NODE_ENV is "development", so it can never run in a production build.
 * Set DISABLE_DEMO_LOGIN=true in .env.local to turn it off locally too.
 */
export const DEMO_COOKIE = "hrms_demo_session";
export const DEMO_PASSWORD = "password";

export function isDemoLoginEnabled() {
  return process.env.NODE_ENV === "development" && process.env.DISABLE_DEMO_LOGIN !== "true";
}

export function resolveDemoLogin(email: string, password: string): AuthUser | null {
  if (!isDemoLoginEnabled() || password !== DEMO_PASSWORD) return null;
  const normalized = email.trim().toLowerCase();
  return demoAccounts.find((account) => account.email.toLowerCase() === normalized) ?? null;
}

export function setDemoSessionCookie(response: NextResponse, user: AuthUser) {
  response.cookies.set(DEMO_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearDemoSessionCookie(response: NextResponse) {
  response.cookies.set(DEMO_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

export function listDemoUsers() {
  return demoAccounts.map((account) => ({
    email: account.email,
    name: account.name,
    role: account.role,
    roles: account.roles ?? [account.role],
    companyId: account.companyId,
  }));
}

async function demoSessionUser(): Promise<AuthUser | null> {
  if (!isDemoLoginEnabled()) return null;
  const store = await cookies();
  const id = store.get(DEMO_COOKIE)?.value;
  if (!id) return null;
  return demoAccounts.find((account) => account.id === id) ?? null;
}

/** Resolve identity: the dev demo session first, otherwise a verified Supabase Auth session. */
export async function getSessionUser(): Promise<AuthUser | null> {
  const demo = await demoSessionUser();
  if (demo) return demo;
  if (!isSupabaseAuthConfigured()) return null;
  try {
    return await getAuthenticatedHrmsUser();
  } catch (error) {
    console.error("Supabase session validation failed", error);
    return null;
  }
}
