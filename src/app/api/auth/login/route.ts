import { resolveLogin } from "@/lib/data";
import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { setSessionCookie } from "@/lib/session";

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

  const user = resolveLogin(email, password);
  if (!user) {
    return jsonError(
      401,
      "INVALID_CREDENTIALS",
      "Use a demo account with password “password”.",
    );
  }

  const response = jsonOk({
    user,
    message: "Signed in successfully.",
  });
  setSessionCookie(response, user);
  return response;
}