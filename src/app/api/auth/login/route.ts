import { resolveLogin } from "@/lib/data";
import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { homePathForRole } from "@/lib/roles";
import { setSessionCookie } from "@/lib/session";
import { resolveManagedLogin } from "@/lib/users";

export async function POST(request: Request) {
  await simulateLatency();

  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const email = body.email?.trim() ?? "";
  const password = body.password ?? "";

  if (!email || !password) {
    return jsonError(400, "VALIDATION_ERROR", "Email and password are required.");
  }

  const user = resolveLogin(email, password) ?? resolveManagedLogin(email, password);
  if (!user) {
    return jsonError(
      401,
      "INVALID_CREDENTIALS",
      "Use an Orange Data Tech demo persona (e.g. harsh.dubey@orangedatatech.com) with password “password”.",
    );
  }

  const response = jsonOk({
    user,
    homePath: homePathForRole(user.role),
    message: "Signed in successfully.",
  });
  setSessionCookie(response, user);
  return response;
}