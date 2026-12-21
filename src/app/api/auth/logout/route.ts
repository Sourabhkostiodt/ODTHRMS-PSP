import { jsonOk, simulateLatency } from "@/lib/api";
import { clearDemoSessionCookie } from "@/lib/session";
import { createSupabaseServerClient, isSupabaseAuthConfigured } from "@/lib/supabase/server";

export async function POST() {
  await simulateLatency(60);
  if (isSupabaseAuthConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  const response = await jsonOk({ message: "Signed out." });
  clearDemoSessionCookie(response);
  return response;
}
