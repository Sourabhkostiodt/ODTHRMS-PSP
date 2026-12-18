"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Briefcase,
  ClipboardList,
  FileSearch,
  GraduationCap,
  Headphones,
  Layers,
  Receipt,
  Scale,
  ShieldCheck,
  UserPlus,
  Workflow,
} from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import type { FeatureArtVariant } from "@/components/feature-art";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { MODULE_META, type ModuleId } from "@/lib/permissions/catalog";

const MODULE_HERO: Partial<
  Record<
    ModuleId,
    {
      variant: FeatureArtVariant;
      badge: string;
      badgeIcon: typeof Briefcase;
      kicker: string;
      title: string;
      stats: { label: string; value: string | number }[];
    }
  >
> = {
  recruitment: {
    variant: "recruitment",
    badge: "Talent pipeline",
    badgeIcon: Briefcase,
    kicker: "Coming soon",
    title: "Hire with a clear pipeline",
    stats: [
      { label: "Open", value: "—" },
      { label: "Offers", value: "—" },
      { label: "Joined", value: "—" },
    ],
  },
  onboarding: {
    variant: "onboarding",
    badge: "Day-one ready",
    badgeIcon: UserPlus,
    kicker: "Coming soon",
    title: "Guide every new joiner",
    stats: [
      { label: "Active", value: "—" },
      { label: "Tasks", value: "—" },
      { label: "Done", value: "—" },
    ],
  },
  expenses: {
    variant: "expenses",
    badge: "Claims desk",
    badgeIcon: Receipt,
    kicker: "Coming soon",
    title: "Submit and approve claims",
    stats: [
      { label: "Pending", value: "—" },
      { label: "Paid", value: "—" },
      { label: "Policy", value: "Live" },
    ],
  },
  learning: {
    variant: "learning",
    badge: "Growth",
    badgeIcon: GraduationCap,
    kicker: "Coming soon",
    title: "Courses and skill paths",
    stats: [
      { label: "Courses", value: "—" },
      { label: "In progress", value: "—" },
      { label: "Done", value: "—" },
    ],
  },
  assets: {
    variant: "assets",
    badge: "IT inventory",
    badgeIcon: Layers,
    kicker: "Coming soon",
    title: "Track assigned equipment",
    stats: [
      { label: "Assigned", value: "—" },
      { label: "Spare", value: "—" },
      { label: "Repair", value: "—" },
    ],
  },
  helpdesk: {
    variant: "helpdesk",
    badge: "Support",
    badgeIcon: Headphones,
    kicker: "Coming soon",
    title: "Resolve employee tickets",
    stats: [
      { label: "Open", value: "—" },
      { label: "SLA", value: "—" },
      { label: "Closed", value: "—" },
    ],
  },
  reports: {
    variant: "reports",
    badge: "Insights",
    badgeIcon: FileSearch,
    kicker: "Coming soon",
    title: "HR and payroll analytics",
    stats: [
      { label: "Saved", value: "—" },
      { label: "Exports", value: "—" },
      { label: "Live", value: "Soon" },
    ],
  },
  compliance: {
    variant: "compliance",
    badge: "Statutory",
    badgeIcon: Scale,
    kicker: "Coming soon",
    title: "PF, ESI, PT, and TDS ready",
    stats: [
      { label: "Filings", value: "—" },
      { label: "Due", value: "—" },
      { label: "Clean", value: "—" },
    ],
  },
  workflows: {
    variant: "workflows",
    badge: "Automation",
    badgeIcon: Workflow,
    kicker: "Coming soon",
    title: "Approval flows that scale",
    stats: [
      { label: "Flows", value: "—" },
      { label: "Rules", value: "—" },
      { label: "Active", value: "—" },
    ],
  },
  audit: {
    variant: "audit",
    badge: "Trail",
    badgeIcon: ShieldCheck,
    kicker: "Coming soon",
    title: "Login and change history",
    stats: [
      { label: "Events", value: "—" },
      { label: "Users", value: "—" },
      { label: "Export", value: "Soon" },
    ],
  },
};

export default function ModulePlaceholderPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug as ModuleId;
  const meta = MODULE_META[slug];
  const hero =
    MODULE_HERO[slug] ??
    ({
      variant: "dashboard" as FeatureArtVariant,
      badge: "Module",
      badgeIcon: ClipboardList,
      kicker: "Coming soon",
      title: meta?.label ?? slug,
      stats: [
        { label: "Status", value: "Soon" },
        { label: "Nav", value: "Live" },
        { label: "Roles", value: "Ready" },
      ],
    });

  return (
    <div className="animate-fade-in space-y-4">
      <PageHeader
        eyebrow="Module"
        title={meta?.label ?? slug}
        description={
          meta?.description ??
          "This module is defined in the permission catalog and will be built in a later phase."
        }
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: meta?.label ?? slug },
        ]}
      />

      <FeatureHero
        variant={hero.variant}
        badge={hero.badge}
        badgeIcon={hero.badgeIcon}
        kicker={hero.kicker}
        title={hero.title}
        description={
          meta?.description ??
          "Navigation and permissions are live. Screens and workflows land in later roadmap phases."
        }
        stats={hero.stats}
      />

      <div className="rounded-2xl border border-dashed border-orange-500/40 bg-orange-50/50 p-6 dark:border-orange-400/30 dark:bg-orange-950/20">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
          Module scaffolded — not implemented yet
        </p>
        <p className="mt-2 max-w-2xl text-sm font-light text-slate-600 dark:text-slate-400">
          Navigation and role permissions for <span className="font-medium">{meta?.label ?? slug}</span>{" "}
          are live. Screens and workflows land in later roadmap phases (recruitment, payroll engine,
          helpdesk, compliance, etc.).
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
          <Button asChild>
            <Link href="/users">Manage roles</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
