import { getAuthenticatedHrmsUser } from "@/lib/supabase/auth-user";
import { isSupabaseAuthConfigured } from "@/lib/supabase/server";
import type { AuthUser } from "@/lib/types";

/** Resolve identity from a verified Supabase Auth session and database role rows. */
export async function getSessionUser(): Promise<AuthUser | null> {
  if (!isSupabaseAuthConfigured()) return null;
  try {
    return await getAuthenticatedHrmsUser();
  } catch (error) {
    console.error("Supabase session validation failed", error);
    return null;
  }
}
