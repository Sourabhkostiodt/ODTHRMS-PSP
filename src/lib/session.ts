import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { DEFAULT_COMPANY_ID } from "@/lib/companies";
import { SESSION_COOKIE } from "@/lib/constants";
import { demoAccounts } from "@/lib/data";
import { normalizeUserRoles } from "@/lib/roles";
import type { AuthUser } from "@/lib/types";

export { SESSION_COOKIE };

function encodeSession(user: AuthUser) {
  return Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
}

function decodeSession(value: string | undefined): AuthUser | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    ) as AuthUser & { roles?: string[]; role?: string };
    if (!parsed?.id || !parsed?.email || !parsed?.employeeId) return null;
    const normalized = normalizeUserRoles(parsed);
    return {
      ...parsed,
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      role: normalized.role,
      roles: normalized.roles,
      companyId: parsed.companyId || DEFAULT_COMPANY_ID,
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(response: NextResponse, user: AuthUser) {
  const normalized = { ...user, ...normalizeUserRoles(user) };
  response.cookies.set(SESSION_COOKIE, encodeSession(normalized), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const store = await cookies();
  return decodeSession(store.get(SESSION_COOKIE)?.value);
}

export function getSessionUserFromRequest(request: NextRequest): AuthUser | null {
  return decodeSession(request.cookies.get(SESSION_COOKIE)?.value);
}

export function getDemoHint() {
  return demoAccounts.map((account) => ({
    email: account.email,
    phone: account.phone,
    role: account.role,
    roles: account.roles,
    name: account.name,
  }));
}
