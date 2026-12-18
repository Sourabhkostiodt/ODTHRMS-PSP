import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type Crumb = {
  label: string;
  href?: string;
};

export function PageHeader({
  eyebrow,
  title,
  description,
  breadcrumbs,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 sm:mb-6", className)}>
      {breadcrumbs?.length ? (
        <nav aria-label="Breadcrumb" className="mb-2">
          <ol className="flex flex-wrap items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            {breadcrumbs.map((crumb, index) => {
              const last = index === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${index}`} className="flex items-center gap-1">
                  {index > 0 ? <ChevronRight className="h-3 w-3 shrink-0 opacity-60" /> : null}
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      className="font-medium text-slate-600 transition hover:text-orange-800 dark:text-slate-300 dark:hover:text-orange-300"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={cn(
                        last
                          ? "font-semibold text-slate-800 dark:text-slate-200"
                          : "font-medium text-slate-600 dark:text-slate-300",
                      )}
                      aria-current={last ? "page" : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-800 dark:text-orange-300">
              {eyebrow}
            </p>
          ) : null}
          <h2
            className={cn(
              "text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 md:text-[1.75rem]",
              eyebrow && "mt-1",
            )}
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400 md:text-[0.95rem]">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
