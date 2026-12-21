import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { homePathForRole } from "@/lib/roles";
import { isDemoLoginEnabled, resolveDemoLogin, setDemoSessionCookie } from "@/lib/session";
import { getAuthenticatedHrmsUser } from "@/lib/supabase/auth-user";
import { createSupabaseServerClient, isSupabaseAuthConfigured } from "@/lib/supabase/server";

export async function POST(request: Request) {
  await simulateLatency(80);

  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (!email || !password) {
    return jsonError(400, "VALIDATION_ERROR", "Email and password are required.");
  }

  // Local development demo accounts (password "password"). Disabled outside `next dev`.
  const demoUser = resolveDemoLogin(email, password);
  if (demoUser) {
    const response = await jsonOk({
      user: demoUser,
      homePath: homePathForRole(demoUser.role),
      message: "Signed in successfully.",
    });
    setDemoSessionCookie(response, demoUser);
    return response;
  }

  if (isDemoLoginEnabled() && !isSupabaseAuthConfigured()) {
    return jsonError(401, "INVALID_CREDENTIALS", "Use a demo account with password “password”.");
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return jsonError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }

    const user = await getAuthenticatedHrmsUser();
    if (!user) {
      await supabase.auth.signOut();
      return jsonError(
        403,
        "HRMS_ACCOUNT_NOT_LINKED",
        "Your verified Supabase login is not linked to an active HRMS account and role.",
      );
    }

    return jsonOk({ user, homePath: homePathForRole(user.role), message: "Signed in successfully." });
  } catch (error) {
    console.error("Supabase login is unavailable", error);
    return jsonError(503, "AUTH_UNAVAILABLE", "Supabase Auth is not configured or available.");
  }
}
