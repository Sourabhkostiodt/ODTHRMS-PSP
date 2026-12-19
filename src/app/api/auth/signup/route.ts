import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { query } from "@/lib/postgres";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
  const atIndex = email.indexOf("@");
  const domain = email.slice(atIndex + 1);
  if (email.length > 254 || atIndex < 1 || !domain.includes(".") || /\s/.test(email)) {
    return jsonError(400, "VALIDATION_ERROR", "Enter a valid work email address.");
  }
  if (password.length < 12) {
    return jsonError(400, "WEAK_PASSWORD", "Use a password with at least 12 characters.");
  }

  try {
    const account = await query<{ id: string }>(
      "select id from public.user_accounts where lower(email) = $1 and is_active limit 1",
      [email],
    );
    if (!account.rowCount) {
      return jsonError(403, "HRMS_ACCOUNT_NOT_FOUND", "Ask your HR administrator to create your HRMS account first.");
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) {
      console.error("Supabase signup failed", error.message);
      return jsonError(400, "SIGNUP_FAILED", "Could not create the account. Check the email and try again.");
    }

    return jsonOk({ message: "Check your work email to confirm the account, then sign in." });
  } catch (error) {
    console.error("Supabase signup is unavailable", error);
    return jsonError(503, "AUTH_UNAVAILABLE", "Supabase Auth is not configured or available.");
  }
}
