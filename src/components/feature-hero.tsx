import type { LucideIcon } from "lucide-react";
import { Sparkles } from "lucide-react";
import { FeatureArt, type FeatureArtVariant } from "@/components/feature-art";
import { cn } from "@/lib/utils";

export type FeatureHeroStat = {
  label: string;
  value: string | number;
  icon?: LucideIcon;
};

export function FeatureHero({
  variant,
  badge = "Overview",
  badgeIcon: BadgeIcon = Sparkles,
  kicker,
  title,
  description,
  meta,
  stats,
  artStats,
  className,
}: {
  variant: FeatureArtVariant;
  badge?: string;
  badgeIcon?: LucideIcon;
  kicker?: string;
  title: string;
  description?: string;
  meta?: React.ReactNode;
  stats?: FeatureHeroStat[];
  artStats?: FeatureHeroStat[];
  className?: string;
}) {
  return (
    <section
      className={cn(
        "holiday-hero relative mb-5 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-soft dark:border-neutral-800 dark:bg-neutral-950",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_0%,rgba(249,115,22,0.07),transparent_48%),radial-gradient(ellipse_at_92%_85%,rgba(14,165,233,0.05),transparent_42%)] dark:bg-[radial-gradient(ellipse_at_20%_0%,rgba(249,115,22,0.18),transparent_55%),radial-gradient(ellipse_at_90%_80%,rgba(251,146,60,0.08),transparent_45%)]"
      />
      <div
        aria-hidden
        className="holiday-orbit pointer-events-none absolute -right-8 top-6 h-28 w-28 rounded-full border border-slate-200/80 dark:border-orange-500/20"
      />
      <div
        aria-hidden
        className="holiday-sparkle pointer-events-none absolute left-[42%] top-8 h-2 w-2 rounded-full bg-orange-500/55 dark:bg-orange-400"
      />
      <div
        aria-hidden
        className="holiday-sparkle pointer-events-none absolute left-[48%] top-16 h-1.5 w-1.5 rounded-full bg-sky-400/70 dark:bg-amber-300"
        style={{ animationDelay: "0.8s" }}
      />

      <div className="relative grid items-center gap-6 p-5 md:grid-cols-[1.15fr_0.85fr] md:p-7 lg:gap-10">
        <div className="holiday-rise space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-700 dark:border-orange-500/25 dark:bg-orange-500/10 dark:text-orange-300">
            <BadgeIcon className="h-3.5 w-3.5 text-orange-600 dark:text-orange-300" />
            {badge}
          </div>

          <div>
            {kicker ? (
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500 dark:text-neutral-400">
                {kicker}
              </p>
            ) : null}
            <h3
              className={cn(
                "text-2xl font-semibold tracking-tight text-slate-900 dark:text-white md:text-3xl",
                kicker && "mt-1",
              )}
            >
              {title}
            </h3>
            {description ? (
              <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-neutral-300">
                {description}
              </p>
            ) : null}
            {meta ? <div className="mt-3">{meta}</div> : null}
          </div>

          {stats?.length ? (
            <div
              className={cn(
                "grid gap-3",
                stats.length === 1 && "grid-cols-1",
                stats.length === 2 && "grid-cols-2",
                stats.length >= 3 && "grid-cols-3",
              )}
            >
              {stats.map((stat, index) => {
                const Icon = stat.icon ?? Sparkles;
                return (
                  <div
                    key={stat.label}
                    className="holiday-chip rounded-2xl border border-slate-200 bg-slate-50/80 p-3 dark:border-neutral-800 dark:bg-neutral-900/80"
                    style={{ animationDelay: `${180 + index * 90}ms` }}
                  >
                    <Icon className="h-4 w-4 text-orange-600 dark:text-orange-500" />
                    <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {stat.value}
                    </p>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-neutral-400">
                      {stat.label}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="holiday-float relative mx-auto w-full max-w-[420px]" style={{ animationDelay: "0.15s" }}>
          <div
            aria-hidden
            className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-slate-300/20 via-transparent to-orange-300/10 blur-xl dark:from-orange-500/20 dark:to-amber-400/10"
          />
          <FeatureArt
            variant={variant}
            stats={artStats ?? stats}
            className="relative w-full rounded-2xl border border-slate-200 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.28)] dark:border-white/10 dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)]"
          />
        </div>
      </div>
    </section>
  );
}
