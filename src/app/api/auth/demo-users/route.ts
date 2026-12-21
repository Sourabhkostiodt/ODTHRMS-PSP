import { NextResponse } from "next/server";
import { ensureDatabase } from "@/lib/db-sync";
import { DEMO_PASSWORD, isDemoLoginEnabled, listDemoUsers } from "@/lib/session";

/** Quick-pick demo users for the login page. Returns nothing outside `next dev`. */
export async function GET() {
  if (!isDemoLoginEnabled()) {
    return NextResponse.json({ enabled: false, password: null, users: [] });
  }
  await ensureDatabase();
  return NextResponse.json({ enabled: true, password: DEMO_PASSWORD, users: listDemoUsers() });
}
