import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";
import { demoAccounts } from "@/lib/data";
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
    ) as AuthUser;
    if (!parsed?.id || !parsed?.email || !parsed?.employeeId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(response: NextResponse, user: AuthUser) {
  response.cookies.set(SESSION_COOKIE, encodeSession(user), {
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
    role: account.role,
    name: account.name,
  }));
}