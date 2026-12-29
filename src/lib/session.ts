import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { findEmployee } from "@/lib/data";
import { findManagedAccount, findManagedAccountById, listManagedAccounts } from "@/lib/users";
import { getAuthenticatedHrmsUser } from "@/lib/supabase/auth-user";
import { isSupabaseAuthConfigured } from "@/lib/supabase/server";
import type { AuthUser } from "@/lib/types";

/**
 * Demo login (the original "pick a user, password = password" flow).
 *
 * Active in `next dev`, and in production builds without Supabase Auth configured.
 * Set DISABLE_DEMO_LOGIN=true to turn it off.
 */
export const DEMO_COOKIE = "hrms_demo_session";
export const DEMO_PASSWORD = "password";

export function isDemoLoginEnabled() {
  if (process.env.DISABLE_DEMO_LOGIN === "true") return false;
  if (process.env.NODE_ENV === "development") return true;
  return !isSupabaseAuthConfigured();
}

export function resolveDemoLogin(email: string, password: string): AuthUser | null {
  if (!isDemoLoginEnabled() || password !== DEMO_PASSWORD) return null;
  return findManagedAccount(email) ?? null;
}

export function setDemoSessionCookie(response: NextResponse, user: AuthUser) {
  response.cookies.set(DEMO_COOKIE, user.id, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearDemoSessionCookie(response: NextResponse) {
  response.cookies.set(DEMO_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

function stillEmployed(user: AuthUser | null) {
  if (!user) return null;
  return findEmployee(user.employeeId)?.status === "exited" ? null : user;
}

export function listDemoUsers() {
  return listManagedAccounts()
    .filter((account) => findEmployee(account.employeeId)?.status !== "exited")
    .map((account) => ({
      email: account.email,
      name: account.name,
      role: account.role,
      roles: account.roles?.length ? account.roles : [account.role],
      companyId: account.companyId,
    }));
}

async function demoSessionUser(): Promise<AuthUser | null> {
  if (!isDemoLoginEnabled()) return null;
  const store = await cookies();
  const id = store.get(DEMO_COOKIE)?.value;
  if (!id) return null;
  return findManagedAccountById(id);
}

/** Resolve identity: the demo session first, otherwise a verified Supabase Auth session. */
export async function getSessionUser(): Promise<AuthUser | null> {
  const demo = stillEmployed(await demoSessionUser());
  if (demo) return demo;
  if (!isSupabaseAuthConfigured()) return null;
  try {
    return stillEmployed(await getAuthenticatedHrmsUser());
  } catch (error) {
    console.error("Supabase session validation failed", error);
    return null;
  }
}
