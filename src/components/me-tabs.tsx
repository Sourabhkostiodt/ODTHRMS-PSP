"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Child pages under the Workspace parent section. */
export const WORKSPACE_TABS = [
  { href: "/attendance", label: "Attendance" },
  { href: "/leave", label: "Leave" },
  { href: "/finance", label: "Finances" },
  { href: "/payroll", label: "Payslips" },
  { href: "/documents", label: "Documents" },
  { href: "/profile", label: "Profile" },
] as const;

export function isWorkspacePath(pathname: string) {
  return WORKSPACE_TABS.some(
    (tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`),
  );
}

export function MeTabs() {
  const pathname = usePathname();
  // Safety: never render outside Workspace child routes.
  if (!isWorkspacePath(pathname)) return null;

  return (
    <div className="mb-5 overflow-x-auto">
      <div className="inline-flex min-w-full gap-1 rounded-xl border border-slate-200 bg-white/80 p-1 dark:border-slate-800 dark:bg-slate-900/80 sm:min-w-0">
        {WORKSPACE_TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition",
                active
                  ? "bg-orange-800 text-white dark:bg-orange-700"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
