import { NextResponse } from "next/server";
import { ensureDatabase } from "@/lib/db-sync";
import { publicUrl } from "@/lib/public-origin";
import { homePathForUser } from "@/lib/roles";
import { getAuthenticatedHrmsUser } from "@/lib/supabase/auth-user";
import { createSupabaseServerClient, isSupabaseAuthConfigured } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!isSupabaseAuthConfigured() || !code) {
    return NextResponse.redirect(publicUrl(request, "/login?sso=failed"));
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(publicUrl(request, "/login?sso=failed"));
  await ensureDatabase();
  const user = await getAuthenticatedHrmsUser();
  if (user && (await import("@/lib/data")).findEmployee(user.employeeId)?.status === "exited") {
    await supabase.auth.signOut();
    return NextResponse.redirect(publicUrl(request, "/login?sso=unlinked"));
  }
  if (!user) {
    await supabase.auth.signOut();
    return NextResponse.redirect(publicUrl(request, "/login?sso=unlinked"));
  }
  return NextResponse.redirect(publicUrl(request, homePathForUser(user)));
}
