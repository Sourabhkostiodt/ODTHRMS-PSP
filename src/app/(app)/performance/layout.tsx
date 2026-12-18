import { Target } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { PageHeader } from "@/components/page-header";
import { PerformanceTabs } from "@/components/performance-tabs";

export default function PerformanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="animate-fade-in w-full">
      <PageHeader
        eyebrow="Performance"
        title="Align goals, skills, and growth"
        description="KRAs, 1:1 meetings, skills, and growth plans for your role."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Performance" },
        ]}
        className="mb-1"
      />
      <FeatureHero
        variant="performance"
        badge="Talent cycle"
        badgeIcon={Target}
        kicker="Goals"
        title="Align goals, skills, and growth"
        description="Track KRAs, run 1:1s, rate skills, and keep growth plans moving."
        stats={[
          { label: "KRAs", value: "Live" },
          { label: "1:1s", value: "Open" },
          { label: "Skills", value: "Rated" },
        ]}
      />
      <PerformanceTabs />
      {children}
    </div>
  );
}
