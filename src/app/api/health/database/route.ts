import { NextResponse } from "next/server";
import { query } from "@/lib/postgres";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const headers = { "Cache-Control": "no-store, max-age=0" };
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      {
        status: process.env.VERCEL ? "not_configured" : "local_mode",
        source: process.env.VERCEL ? "none" : "sqlite",
        authConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
      },
      { headers },
    );
  }

  try {
    const result = await query<{
      companies: string;
      employees: string;
      accounts: string;
      snapshot_collections: string;
    }>(`select
      (select count(*)::text from public.companies) as companies,
      (select count(*)::text from public.employees) as employees,
      (select count(*)::text from public.user_accounts) as accounts,
      (select count(*)::text from public.app_data where data_type like 'hrms_snapshot:%') as snapshot_collections`);

    return NextResponse.json(
      {
        status: "connected",
        source: "supabase_postgres",
        authConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
        counts: result.rows[0],
        checkedAt: new Date().toISOString(),
      },
      { headers },
    );
  } catch (error) {
    console.error("Database health check failed", error);
    return NextResponse.json(
      {
        status: "unavailable",
        source: "supabase_postgres",
        authConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
      },
      { status: 503, headers },
    );
  }
}
