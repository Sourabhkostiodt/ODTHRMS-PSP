import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeUserRoles } from "@/lib/roles";
import type { AuthUser } from "@/lib/types";

export async function getAuthenticatedHrmsUser(): Promise<AuthUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  const authEmail = authData.user?.email;
  if (authError || !authData.user?.email_confirmed_at || !authEmail) return null;
  const authUser = authData.user;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, account_id, company_id, employee_id, display_name, phone")
    .eq("id", authUser.id)
    .eq("is_active", true)
    .maybeSingle();
  const accountId = profile?.account_id;
  const employeeId = profile?.employee_id;
  const companyId = profile?.company_id;
  if (profileError || !profile || !accountId || !employeeId || !companyId) return null;

  const { data: assignments, error: rolesError } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("account_id", accountId)
    .or(`company_id.eq.${companyId},company_id.is.null`);
  if (rolesError) return null;

  const normalized = normalizeUserRoles({
    role: assignments?.[0]?.role_id ?? "employee",
    roles: assignments?.map((row) => row.role_id) ?? [],
  });

  return {
    id: profile.account_id,
    email: authEmail,
    name: profile.display_name,
    phone: profile.phone ?? "",
    role: normalized.role,
    roles: normalized.roles,
    employeeId,
    companyId,
  };
}
