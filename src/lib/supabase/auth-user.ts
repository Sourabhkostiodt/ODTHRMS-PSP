import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findManagedAccount } from "@/lib/users";
import type { AuthUser } from "@/lib/types";

/**
 * Map a verified Supabase Auth identity to its HRMS account by email.
 * Roles and company come from the server-side HRMS data, never from client-writable rows.
 * Callers must run ensureDatabase() first.
 */
export async function getAuthenticatedHrmsUser(): Promise<AuthUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  const authEmail = authData.user?.email;
  if (authError || !authData.user?.email_confirmed_at || !authEmail) return null;

  const account = findManagedAccount(authEmail);
  if (!account?.employeeId || !account.companyId) return null;
  return { ...account, phone: account.phone ?? "", roles: [...account.roles] };
}
