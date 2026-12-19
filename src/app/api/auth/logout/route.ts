import { jsonOk, simulateLatency } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  await simulateLatency(60);
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return jsonOk({ message: "Signed out." });
}