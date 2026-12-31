import { FeatureHero, type FeatureHeroStat } from "@/components/feature-hero";
import type { FeatureArtVariant } from "@/components/feature-art";
import { MeTabs } from "@/components/me-tabs";
import { PageHeader, type Crumb } from "@/components/page-header";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Parent Workspace chrome: page header + child-section tabs.
 * Only used on Workspace child routes (Attendance, Leave, Finances, …).
 */
export function WorkspacePage({
  eyebrow = "Workspace",
  title,
  description,
  breadcrumbs,
  action,
  children,
  className,
  hero,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  hero?: {
    variant: FeatureArtVariant;
    badge?: string;
    badgeIcon?: LucideIcon;
    kicker?: string;
    title?: string;
    description?: string;
    stats?: FeatureHeroStat[];
    artStats?: FeatureHeroStat[];
  };
}) {
  const crumbs =
    breadcrumbs ??
    ([
      { label: "Home", href: "/dashboard" },
      { label: "Workspace", href: "/attendance" },
      { label: title },
    ] satisfies Crumb[]);

  return (
    <div className={cn("w-full", className)}>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={hero ? undefined : description}
        breadcrumbs={crumbs}
        action={action}
        className="mb-3"
      />
      {hero ? (
        <FeatureHero
          variant={hero.variant}
          badge={hero.badge}
          badgeIcon={hero.badgeIcon}
          kicker={hero.kicker}
          title={hero.title ?? title}
          description={hero.description ?? description}
          stats={hero.stats}
          artStats={hero.artStats}
        />
      ) : null}
      <MeTabs />
      {children}
    </div>
  );
}
