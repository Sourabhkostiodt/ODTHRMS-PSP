import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";
import { canAccessPath } from "@/lib/permissions/routes";
import { homePathForRole } from "@/lib/roles";
import type { AuthUser } from "@/lib/types";

const publicPaths = ["/login"];

function readSession(request: NextRequest): AuthUser | null {
  const raw = request.cookies.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    ) as AuthUser;
    if (!parsed?.id || !parsed?.email || !parsed?.role) return null;
    return { ...parsed, phone: typeof parsed.phone === "string" ? parsed.phone : "" };
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const user = readSession(request);
  const hasSession = Boolean(user);
  const isPublic = publicPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  const isApi = pathname.startsWith("/api/");

  if (isApi) {
    return NextResponse.next();
  }

  if (!hasSession && !isPublic && pathname !== "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (hasSession && (pathname === "/login" || pathname === "/")) {
    const url = request.nextUrl.clone();
    url.pathname = homePathForRole(user!.role);
    return NextResponse.redirect(url);
  }

  if (!hasSession && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (hasSession && !isPublic && !canAccessPath(pathname, user!)) {
    const url = request.nextUrl.clone();
    url.pathname = homePathForRole(user!.role);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
