import { NextResponse } from "next/server";
import { publicOrigin, publicUrl } from "@/lib/public-origin";
import { createSupabaseServerClient, isSupabaseAuthConfigured } from "@/lib/supabase/server";

export async function GET(request: Request) {
  if (!isSupabaseAuthConfigured()) {
    return NextResponse.redirect(publicUrl(request, "/login?sso=unavailable"));
  }
  const supabase = await createSupabaseServerClient();
  const origin = publicOrigin(request);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/api/auth/callback` },
  });
  if (error || !data.url) {
    return NextResponse.redirect(publicUrl(request, "/login?sso=failed"));
  }
  return NextResponse.redirect(data.url);
}
