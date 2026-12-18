"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/performance/kras", label: "KRAs" },
  { href: "/performance/meetings", label: "1:1 Meetings" },
  { href: "/performance/skills", label: "Skills" },
  { href: "/performance/growth", label: "Growth" },
];

export function PerformanceTabs() {
  const pathname = usePathname();
  return (
    <div className="mb-5 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      <div className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "relative px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] transition",
                active
                  ? "text-orange-800 dark:text-orange-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100",
              )}
            >
              {tab.label}
              {active ? (
                <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-orange-700 dark:bg-orange-400" />
              ) : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
