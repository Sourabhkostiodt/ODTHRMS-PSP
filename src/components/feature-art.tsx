import { cn } from "@/lib/utils";

export type FeatureArtVariant =
  | "dashboard"
  | "holidays"
  | "attendance"
  | "leave"
  | "payroll"
  | "finance"
  | "people"
  | "team"
  | "org"
  | "documents"
  | "performance"
  | "recruitment"
  | "onboarding"
  | "expenses"
  | "learning"
  | "assets"
  | "helpdesk"
  | "reports"
  | "compliance"
  | "workflows"
  | "audit"
  | "companies"
  | "users"
  | "services"
  | "billing"
  | "settings"
  | "profile";

function ArtShell({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 480 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className={cn("feature-art block", className)}
    >
      <defs>
        <linearGradient id="fa-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--fa-bg)" />
          <stop offset="100%" stopColor="var(--fa-bg-2)" />
        </linearGradient>
        <filter id="fa-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="var(--fa-shadow)" />
        </filter>
      </defs>
      <rect width="480" height="360" rx="28" fill="url(#fa-sky)" />
      <circle cx="420" cy="48" r="56" fill="var(--fa-accent)" opacity="0.12" className="holiday-sparkle" />
      <circle cx="36" cy="300" r="40" fill="var(--fa-sky)" opacity="0.1" />
      {children}
    </svg>
  );
}

type Num = number | string;

function Panel({
  x,
  y,
  w,
  h,
  r = 18,
}: {
  x: Num;
  y: Num;
  w: Num;
  h: Num;
  r?: Num;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      fill="var(--fa-panel)"
      stroke="var(--fa-line)"
      strokeWidth="1.5"
      filter="url(#fa-soft)"
    />
  );
}

function Caption({ x, y, text }: { x: Num; y: Num; text: string }) {
  return (
    <text
      x={x}
      y={y}
      fill="var(--fa-muted)"
      fontFamily="Segoe UI, Arial, sans-serif"
      fontSize="11"
      fontWeight="600"
      letterSpacing="1.4"
    >
      {text}
    </text>
  );
}

function Title({ x, y, text }: { x: Num; y: Num; text: string }) {
  return (
    <text
      x={x}
      y={y}
      fill="var(--fa-ink)"
      fontFamily="Segoe UI, Arial, sans-serif"
      fontSize="18"
      fontWeight="700"
    >
      {text}
    </text>
  );
}

function Scene({
  variant,
  stats,
}: {
  variant: FeatureArtVariant;
  stats?: { label: string; value: string | number }[];
}) {
  switch (variant) {
    case "holidays":
      return <HolidaysScene />;
    case "attendance":
      return <AttendanceScene />;
    case "leave":
      return <LeaveScene stats={stats} />;
    case "payroll":
    case "billing":
      return <PayslipScene label={variant === "billing" ? "SEAT BILLING" : "PAYSLIP"} />;
    case "finance":
    case "expenses":
      return <WalletScene label={variant === "expenses" ? "CLAIMS" : "FINANCES"} />;
    case "people":
    case "users":
      return <PeopleScene label={variant === "users" ? "USERS & ROLES" : "PEOPLE DIRECTORY"} />;
    case "team":
      return <TeamScene />;
    case "org":
      return <OrgScene />;
    case "documents":
    case "audit":
    case "compliance":
      return (
        <DocsScene
          label={
            variant === "audit" ? "AUDIT TRAIL" : variant === "compliance" ? "COMPLIANCE" : "DOCUMENTS"
          }
        />
      );
    case "performance":
      return <TargetScene />;
    case "recruitment":
      return <HiringScene />;
    case "onboarding":
      return <ChecklistScene label="ONBOARDING" />;
    case "learning":
      return <LearningScene />;
    case "assets":
      return <LaptopScene />;
    case "helpdesk":
      return <ChatScene />;
    case "reports":
      return <ChartScene />;
    case "workflows":
    case "services":
      return <FlowScene label={variant === "services" ? "SERVICES" : "WORKFLOWS"} />;
    case "companies":
      return <BuildingScene />;
    case "settings":
      return <SettingsScene />;
    case "profile":
      return <IdCardScene />;
    case "dashboard":
    default:
      return <DashboardScene stats={stats} />;
  }
}

function DashboardScene({ stats }: { stats?: { label: string; value: string | number }[] }) {
  const cards = [0, 1, 2].map((i) => String(stats?.[i]?.value ?? "—"));
  return (
    <g>
      <Caption x="36" y="48" text="HOME" />
      <Title x="36" y="76" text="Today at a glance" />
      {[0, 1, 2].map((i) => (
        <g key={i} className="holiday-rise" style={{ animationDelay: `${i * 90}ms` }}>
          <Panel x={36 + i * 138} y={104} w={124} h={88} r={16} />
          <rect x={52 + i * 138} y={122} width="40" height="8" rx="4" fill="var(--fa-soft)" />
          <text
            x={52 + i * 138}
            y={168}
            fill="var(--fa-ink)"
            fontSize="26"
            fontWeight="700"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {cards[i]}
          </text>
        </g>
      ))}
      <Panel x="36" y="214" w="408" h="110" />
      {[48, 72, 58, 90, 76, 98, 82].map((h, i) => (
        <rect
          key={i}
          x={60 + i * 52}
          y={300 - h}
          width="28"
          height={h}
          rx="8"
          fill={i % 2 ? "var(--fa-accent)" : "var(--fa-sky)"}
          opacity={0.85}
          className="holiday-rise"
          style={{ animationDelay: `${120 + i * 50}ms` }}
        />
      ))}
    </g>
  );
}

function HolidaysScene() {
  return (
    <g>
      <Caption x="36" y="44" text="LEAVE" />
      <Title x="36" y="72" text="Holiday calendar" />
      <Panel x="56" y="96" w="280" h="220" r={22} />
      <rect x="56" y="96" width="280" height="52" rx="22" fill="var(--fa-accent)" />
      <rect x="56" y="128" width="280" height="20" fill="var(--fa-accent)" />
      <rect x="96" y="84" width="16" height="36" rx="8" fill="var(--fa-panel)" stroke="var(--fa-line)" />
      <rect x="280" y="84" width="16" height="36" rx="8" fill="var(--fa-panel)" stroke="var(--fa-line)" />
      <text
        x="196"
        y="128"
        textAnchor="middle"
        fill="var(--fa-soft)"
        fontSize="15"
        fontWeight="700"
        fontFamily="Segoe UI, Arial, sans-serif"
        letterSpacing="2"
      >
        2026
      </text>
      {[
        [120, 180, "3"],
        [220, 214, "15"],
        [160, 248, "8"],
        [260, 282, "25"],
      ].map(([x, y, d], i) => (
        <g key={String(d)} className="holiday-mark" style={{ animationDelay: `${i * 0.3}s` }}>
          <circle cx={Number(x)} cy={Number(y)} r="16" fill="var(--fa-accent)" />
          <text
            x={Number(x)}
            y={Number(y) + 5}
            textAnchor="middle"
            fill="var(--fa-soft)"
            fontSize="12"
            fontWeight="700"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {d}
          </text>
        </g>
      ))}
      <Panel x="352" y="140" w="92" h="120" r={16} />
      <circle cx="398" cy="178" r="18" fill="var(--fa-soft)" />
      <text x="398" y="184" textAnchor="middle" fontSize="14" fill="var(--fa-accent)">
        ★
      </text>
      <text
        x="398"
        y="220"
        textAnchor="middle"
        fill="var(--fa-ink)"
        fontSize="11"
        fontWeight="600"
        fontFamily="Segoe UI, Arial, sans-serif"
      >
        Next
      </text>
      <text
        x="398"
        y="238"
        textAnchor="middle"
        fill="var(--fa-muted)"
        fontSize="10"
        fontFamily="Segoe UI, Arial, sans-serif"
      >
        break
      </text>
    </g>
  );
}

function AttendanceScene() {
  return (
    <g>
      <Caption x="36" y="44" text="TIME" />
      <Title x="36" y="72" text="Clock in desk" />
      <g className="holiday-float">
        <circle cx="160" cy="200" r="88" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="2" filter="url(#fa-soft)" />
        <circle cx="160" cy="200" r="70" fill="var(--fa-panel-2)" stroke="var(--fa-line)" />
        <circle cx="160" cy="200" r="8" fill="var(--fa-accent)" className="holiday-mark" />
        <line x1="160" y1="200" x2="160" y2="150" stroke="var(--fa-ink)" strokeWidth="5" strokeLinecap="round" />
        <line x1="160" y1="200" x2="198" y2="200" stroke="var(--fa-accent)" strokeWidth="4" strokeLinecap="round" />
      </g>
      <Panel x="280" y="120" w="160" h="180" r={18} />
      <rect x="300" y="144" width="120" height="14" rx="7" fill="var(--fa-soft)" />
      <rect x="300" y="176" width="88" height="10" rx="5" fill="var(--fa-line)" />
      <rect x="300" y="206" width="100" height="10" rx="5" fill="var(--fa-line)" />
      <rect x="300" y="246" width="120" height="36" rx="12" fill="var(--fa-accent)" />
      <text
        x="360"
        y="270"
        textAnchor="middle"
        fill="var(--fa-soft)"
        fontSize="13"
        fontWeight="700"
        fontFamily="Segoe UI, Arial, sans-serif"
      >
        Punch in
      </text>
    </g>
  );
}

function LeaveScene({ stats }: { stats?: { label: string; value: string | number }[] }) {
  const casual = stats?.find((stat) => /casual/i.test(stat.label))?.value ?? stats?.[0]?.value ?? "—";
  const sick = stats?.find((stat) => /sick/i.test(stat.label))?.value;
  const earned = stats?.find((stat) => /earned/i.test(stat.label))?.value;
  const pending = stats?.find((stat) => /pending/i.test(stat.label))?.value;
  const rows = [
    { label: "Casual", value: casual },
    { label: "Sick", value: sick ?? "—" },
    { label: "Earned", value: earned ?? pending ?? "—" },
  ];
  return (
    <g>
      <Caption x="36" y="44" text="LEAVE" />
      <Title x="36" y="72" text="Balance & requests" />
      <g transform="translate(70 120)">
        <circle r="70" cx="70" cy="70" fill="none" stroke="var(--fa-line)" strokeWidth="14" />
        <circle
          r="70"
          cx="70"
          cy="70"
          fill="none"
          stroke="var(--fa-accent)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray="440"
          strokeDashoffset="160"
          transform="rotate(-90 70 70)"
          className="holiday-mark"
        />
        <text
          x="70"
          y="66"
          textAnchor="middle"
          fill="var(--fa-ink)"
          fontSize="28"
          fontWeight="700"
          fontFamily="Segoe UI, Arial, sans-serif"
        >
          {casual}
        </text>
        <text
          x="70"
          y="90"
          textAnchor="middle"
          fill="var(--fa-muted)"
          fontSize="12"
          fontFamily="Segoe UI, Arial, sans-serif"
        >
          days left
        </text>
      </g>
      <Panel x="250" y="118" w="190" h="180" />
      {rows.map((row, i) => (
        <g key={row.label}>
          <rect x="270" y={146 + i * 46} width="150" height="34" rx="10" fill="var(--fa-panel-2)" stroke="var(--fa-line)" />
          <text
            x="286"
            y={168 + i * 46}
            fill="var(--fa-ink)"
            fontSize="12"
            fontWeight="600"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {row.label}
          </text>
          <text
            x="400"
            y={168 + i * 46}
            textAnchor="end"
            fill="var(--fa-accent)"
            fontSize="12"
            fontWeight="700"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {row.value}
          </text>
        </g>
      ))}
    </g>
  );
}

function PayslipScene({ label }: { label: string }) {
  return (
    <g>
      <Caption x="36" y="44" text={label} />
      <Title x="36" y="72" text={label === "SEAT BILLING" ? "Revenue by seats" : "Itemised pay"} />
      <Panel x="70" y="100" w="340" h="220" r={20} />
      <rect x="94" y="124" width="120" height="12" rx="6" fill="var(--fa-soft)" />
      <rect x="94" y="150" width="80" height="8" rx="4" fill="var(--fa-line)" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x="94" y={180 + i * 28} width="180" height="8" rx="4" fill="var(--fa-line)" />
          <rect
            x={300}
            y={178 + i * 28}
            width="70"
            height="12"
            rx="6"
            fill={i === 3 ? "var(--fa-accent)" : "var(--fa-panel-2)"}
          />
        </g>
      ))}
    </g>
  );
}

function WalletScene({ label }: { label: string }) {
  return (
    <g>
      <Caption x="36" y="44" text={label} />
      <Title x="36" y="72" text={label === "CLAIMS" ? "Expense claims" : "Money desk"} />
      <g className="holiday-float">
        <Panel x="90" y="120" w="300" h="170" r={24} />
        <rect x="90" y="120" width="300" height="54" rx="24" fill="var(--fa-accent)" />
        <rect x="90" y="150" width="300" height="24" fill="var(--fa-accent)" />
        <circle cx="140" cy="148" r="16" fill="var(--fa-soft)" opacity="0.9" />
        <rect x="120" y="210" width="140" height="14" rx="7" fill="var(--fa-line)" />
        <rect x="120" y="240" width="90" height="10" rx="5" fill="var(--fa-soft)" />
        <rect x="300" y="220" width="60" height="36" rx="10" fill="var(--fa-ok)" />
      </g>
    </g>
  );
}

function PeopleScene({ label }: { label: string }) {
  const tones = ["var(--fa-accent)", "var(--fa-ok)", "var(--fa-sky)", "#f59e0b", "#a855f7", "#ef4444"];
  return (
    <g>
      <Caption x="36" y="44" text={label} />
      <Title x="36" y="72" text="Find your people" />
      {tones.map((tone, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = 70 + col * 120;
        const y = 110 + row * 110;
        return (
          <g key={i} className="holiday-rise" style={{ animationDelay: `${i * 70}ms` }}>
            <Panel x={x} y={y} w={100} h={90} r={16} />
            <circle cx={x + 50} cy={y + 34} r="18" fill={tone} />
            <rect x={x + 22} y={y + 62} width="56" height="8" rx="4" fill="var(--fa-line)" />
          </g>
        );
      })}
    </g>
  );
}

function TeamScene() {
  return (
    <g>
      <Caption x="36" y="44" text="MY TEAM" />
      <Title x="36" y="72" text="Who is in today" />
      <Panel x="48" y="100" w="384" h="210" />
      {Array.from({ length: 5 }).map((_, row) =>
        Array.from({ length: 8 }).map((__, col) => {
          const tone =
            (row + col) % 5 === 0
              ? "var(--fa-accent)"
              : (row + col) % 3 === 0
                ? "var(--fa-sky)"
                : "var(--fa-ok)";
          return (
            <rect
              key={`${row}-${col}`}
              x={72 + col * 42}
              y={130 + row * 32}
              width="28"
              height="20"
              rx="6"
              fill={tone}
              opacity={0.35 + ((row + col) % 4) * 0.15}
              className="holiday-rise"
              style={{ animationDelay: `${(row * 8 + col) * 20}ms` }}
            />
          );
        }),
      )}
    </g>
  );
}

function OrgScene() {
  return (
    <g>
      <Caption x="36" y="44" text="ORG CHART" />
      <Title x="36" y="72" text="Reporting lines" />
      <rect x="190" y="110" width="100" height="44" rx="14" fill="var(--fa-accent)" />
      <text
        x="240"
        y="138"
        textAnchor="middle"
        fill="var(--fa-soft)"
        fontSize="13"
        fontWeight="700"
        fontFamily="Segoe UI, Arial, sans-serif"
      >
        Leader
      </text>
      <path d="M240 154v28M120 182h240M120 182v20M240 182v20M360 182v20" stroke="var(--fa-line)" strokeWidth="3" />
      {[120, 240, 360].map((x, i) => (
        <g key={x} className="holiday-rise" style={{ animationDelay: `${i * 100}ms` }}>
          <rect x={x - 50} y="202" width="100" height="44" rx="14" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="1.5" />
          <text
            x={x}
            y="230"
            textAnchor="middle"
            fill="var(--fa-ink)"
            fontSize="12"
            fontWeight="600"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {["HR", "Eng", "Ops"][i]}
          </text>
        </g>
      ))}
      <path d="M240 246v24M200 270h80M200 270v18M280 270v18" stroke="var(--fa-line)" strokeWidth="2" />
      {[200, 280].map((x) => (
        <rect key={x} x={x - 36} y="288" width="72" height="32" rx="10" fill="var(--fa-panel-2)" stroke="var(--fa-line)" />
      ))}
    </g>
  );
}

function DocsScene({ label }: { label: string }) {
  return (
    <g>
      <Caption x="36" y="44" text={label} />
      <Title x="36" y="72" text="Secure file vault" />
      {[0, 1, 2].map((i) => (
        <g key={i} className="holiday-rise" style={{ animationDelay: `${i * 90}ms` }}>
          <rect
            x={90 + i * 18}
            y={110 + i * 16}
            width="220"
            height="170"
            rx="18"
            fill="var(--fa-panel)"
            stroke={i === 2 ? "var(--fa-accent)" : "var(--fa-line)"}
            strokeWidth={i === 2 ? 2.5 : 1.5}
            filter={i === 2 ? "url(#fa-soft)" : undefined}
          />
        </g>
      ))}
      <rect x="160" y="180" width="120" height="10" rx="5" fill="var(--fa-line)" />
      <rect x="160" y="204" width="90" height="10" rx="5" fill="var(--fa-soft)" />
      <rect x="160" y="228" width="100" height="10" rx="5" fill="var(--fa-line)" />
      <circle cx="380" cy="150" r="36" fill="var(--fa-ok)" opacity="0.9" className="holiday-mark" />
      <text x="380" y="156" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="700">
        ✓
      </text>
    </g>
  );
}

function TargetScene() {
  return (
    <g>
      <Caption x="36" y="44" text="PERFORMANCE" />
      <Title x="36" y="72" text="Goals on track" />
      <g className="holiday-float">
        <circle cx="170" cy="210" r="90" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="2" />
        <circle cx="170" cy="210" r="64" fill="var(--fa-soft)" />
        <circle cx="170" cy="210" r="38" fill="var(--fa-accent)" className="holiday-mark" />
        <circle cx="170" cy="210" r="14" fill="var(--fa-panel)" />
      </g>
      <Panel x="290" y="130" w="150" h="180" />
      {[72, 54, 88].map((w, i) => (
        <g key={i}>
          <rect x="310" y={160 + i * 42} width="110" height="10" rx="5" fill="var(--fa-line)" />
          <rect x="310" y={160 + i * 42} width={w} height="10" rx="5" fill="var(--fa-accent)" />
        </g>
      ))}
    </g>
  );
}

function HiringScene() {
  return (
    <g>
      <Caption x="36" y="44" text="RECRUITMENT" />
      <Title x="36" y="72" text="Hiring pipeline" />
      {["Sourced", "Interview", "Offer"].map((label, i) => (
        <g key={label} className="holiday-rise" style={{ animationDelay: `${i * 100}ms` }}>
          <Panel x={48 + i * 140} y={120} w={124} h={180} r={18} />
          <text
            x={110 + i * 140}
            y={150}
            textAnchor="middle"
            fill="var(--fa-muted)"
            fontSize="11"
            fontWeight="600"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {label}
          </text>
          {[0, 1].map((card) => (
            <rect
              key={card}
              x={64 + i * 140}
              y={170 + card * 50}
              width="92"
              height="36"
              rx="10"
              fill={card === 0 ? "var(--fa-soft)" : "var(--fa-panel-2)"}
              stroke="var(--fa-line)"
            />
          ))}
        </g>
      ))}
    </g>
  );
}

function ChecklistScene({ label }: { label: string }) {
  return (
    <g>
      <Caption x="36" y="44" text={label} />
      <Title x="36" y="72" text="Day-one checklist" />
      <Panel x="70" y="110" w="340" h="200" />
      {["Laptop ready", "Accounts created", "Buddy assigned", "Policy signed"].map((item, i) => (
        <g key={item} className="holiday-rise" style={{ animationDelay: `${i * 80}ms` }}>
          <circle
            cx="110"
            cy={150 + i * 38}
            r="12"
            fill="var(--fa-panel-2)"
            stroke="var(--fa-line)"
          />
          <text
            x="140"
            y={155 + i * 38}
            fill="var(--fa-ink)"
            fontSize="14"
            fontWeight="600"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {item}
          </text>
        </g>
      ))}
    </g>
  );
}

function LearningScene() {
  return (
    <g>
      <Caption x="36" y="44" text="LEARNING" />
      <Title x="36" y="72" text="Courses & paths" />
      <g className="holiday-float">
        <rect x="90" y="130" width="160" height="180" rx="16" fill="var(--fa-accent)" transform="rotate(-8 170 220)" />
        <rect x="130" y="120" width="160" height="180" rx="16" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="2" />
        <rect x="154" y="150" width="112" height="10" rx="5" fill="var(--fa-soft)" />
        <rect x="154" y="176" width="88" height="8" rx="4" fill="var(--fa-line)" />
        <rect x="154" y="200" width="100" height="8" rx="4" fill="var(--fa-line)" />
      </g>
      <Panel x="320" y="140" w="120" h="140" r={16} />
      <circle cx="380" cy="188" r="28" fill="var(--fa-sky)" opacity="0.2" />
      <path
        d="M355 188l25-12 25 12-25 12z"
        fill="var(--fa-accent)"
      />
      <path d="M365 194v16c8 8 22 8 30 0v-16" fill="none" stroke="var(--fa-accent)" strokeWidth="3" />
      <text
        x="380"
        y="250"
        textAnchor="middle"
        fill="var(--fa-ink)"
        fontSize="12"
        fontWeight="600"
        fontFamily="Segoe UI, Arial, sans-serif"
      >
        Path
      </text>
    </g>
  );
}

function LaptopScene() {
  return (
    <g>
      <Caption x="36" y="44" text="ASSETS" />
      <Title x="36" y="72" text="Assigned gear" />
      <g className="holiday-float">
        <rect x="100" y="130" width="280" height="160" rx="18" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="2" filter="url(#fa-soft)" />
        <rect x="118" y="148" width="244" height="112" rx="10" fill="var(--fa-bg-2)" />
        <rect x="200" y="290" width="80" height="14" rx="4" fill="var(--fa-line)" />
        <rect x="160" y="304" width="160" height="10" rx="4" fill="var(--fa-muted)" opacity="0.35" />
      </g>
      <circle cx="390" cy="120" r="28" fill="var(--fa-accent)" className="holiday-mark" />
      <text x="390" y="126" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="700">
        IT
      </text>
    </g>
  );
}

function ChatScene() {
  return (
    <g>
      <Caption x="36" y="44" text="HELPDESK" />
      <Title x="36" y="72" text="Tickets & replies" />
      <Panel x="60" y="110" w="220" h="70" r={18} />
      <rect x="80" y="132" width="140" height="10" rx="5" fill="var(--fa-line)" />
      <rect x="80" y="152" width="100" height="8" rx="4" fill="var(--fa-soft)" />
      <Panel x="200" y="200" w="220" h="70" r={18} />
      <rect x="220" y="222" width="150" height="10" rx="5" fill="var(--fa-accent)" opacity="0.35" />
      <rect x="220" y="242" width="110" height="8" rx="4" fill="var(--fa-line)" />
      <circle cx="400" cy="140" r="34" fill="var(--fa-ok)" className="holiday-mark" />
      <text x="400" y="146" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">
        SLA
      </text>
    </g>
  );
}

function ChartScene() {
  return (
    <g>
      <Caption x="36" y="44" text="REPORTS" />
      <Title x="36" y="72" text="Analytics view" />
      <Panel x="48" y="110" w="250" h="200" />
      {[50, 78, 62, 96, 70, 110, 88].map((h, i) => (
        <rect
          key={i}
          x={72 + i * 30}
          y={280 - h}
          width="20"
          height={h}
          rx="6"
          fill={i === 3 ? "var(--fa-accent)" : "var(--fa-sky)"}
          opacity={0.8}
          className="holiday-rise"
          style={{ animationDelay: `${i * 60}ms` }}
        />
      ))}
      <g transform="translate(330 150)">
        <circle r="54" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="2" />
        <path d="M0 0 L54 0 A54 54 0 0 1 16 51 Z" fill="var(--fa-accent)" />
        <path d="M0 0 L16 51 A54 54 0 0 1 -48 -20 Z" fill="var(--fa-sky)" opacity="0.8" />
        <path d="M0 0 L-48 -20 A54 54 0 0 1 54 0 Z" fill="var(--fa-ok)" opacity="0.75" />
        <circle r="22" fill="var(--fa-panel)" />
      </g>
    </g>
  );
}

function FlowScene({ label }: { label: string }) {
  return (
    <g>
      <Caption x="36" y="44" text={label} />
      <Title x="36" y="72" text={label === "SERVICES" ? "Connected services" : "Approval flow"} />
      {["Request", "Review", "Done"].map((step, i) => (
        <g key={step} className="holiday-rise" style={{ animationDelay: `${i * 100}ms` }}>
          <rect
            x={56 + i * 140}
            y="160"
            width="110"
            height="70"
            rx="18"
            fill={i === 2 ? "var(--fa-accent)" : "var(--fa-panel)"}
            stroke="var(--fa-line)"
            strokeWidth="1.5"
            filter="url(#fa-soft)"
          />
          <text
            x={111 + i * 140}
            y="202"
            textAnchor="middle"
            fill={i === 2 ? "var(--fa-soft)" : "var(--fa-ink)"}
            fontSize="14"
            fontWeight="700"
            fontFamily="Segoe UI, Arial, sans-serif"
          >
            {step}
          </text>
          {i < 2 ? (
            <path
              d={`M${166 + i * 140} 195h28`}
              stroke="var(--fa-muted)"
              strokeWidth="3"
              strokeLinecap="round"
            />
          ) : null}
        </g>
      ))}
      <Panel x="80" y="260" w="320" h="50" r={14} />
      <rect x="100" y="278" width="160" height="12" rx="6" fill="var(--fa-line)" />
    </g>
  );
}

function BuildingScene() {
  return (
    <g>
      <Caption x="36" y="44" text="COMPANIES" />
      <Title x="36" y="72" text="Tenant roster" />
      <g className="holiday-float">
        <rect x="150" y="120" width="180" height="190" rx="16" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="2" />
        <rect x="100" y="180" width="70" height="130" rx="12" fill="var(--fa-panel-2)" stroke="var(--fa-line)" />
        <rect x="310" y="160" width="70" height="150" rx="12" fill="var(--fa-panel-2)" stroke="var(--fa-line)" />
        {[0, 1, 2].map((r) =>
          [0, 1].map((c) => (
            <rect
              key={`${r}-${c}`}
              x={178 + c * 50}
              y={150 + r * 42}
              width="28"
              height="22"
              rx="4"
              fill="var(--fa-accent)"
              opacity={0.35 + r * 0.15}
            />
          )),
        )}
      </g>
    </g>
  );
}

function SettingsScene() {
  return (
    <g>
      <Caption x="36" y="44" text="SETTINGS" />
      <Title x="36" y="72" text="Preferences" />
      <g className="holiday-orbit" style={{ transformOrigin: "170px 210px" }}>
        <circle cx="170" cy="210" r="70" fill="var(--fa-panel)" stroke="var(--fa-line)" strokeWidth="2" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <rect
            key={deg}
            x="162"
            y="132"
            width="16"
            height="28"
            rx="4"
            fill="var(--fa-muted)"
            transform={`rotate(${deg} 170 210)`}
          />
        ))}
        <circle cx="170" cy="210" r="28" fill="var(--fa-accent)" />
        <circle cx="170" cy="210" r="10" fill="var(--fa-panel)" />
      </g>
      <Panel x="280" y="140" w="160" h="160" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="300" y={168 + i * 38} width="90" height="10" rx="5" fill="var(--fa-line)" />
          <rect x="400" y={164 + i * 38} width="24" height="18" rx="9" fill={i === 0 ? "var(--fa-accent)" : "var(--fa-soft)"} />
        </g>
      ))}
    </g>
  );
}

function IdCardScene() {
  return (
    <g>
      <Caption x="36" y="44" text="PROFILE" />
      <Title x="36" y="72" text="Your identity card" />
      <g className="holiday-float">
        <Panel x="90" y="110" w="300" h="200" r={22} />
        <circle cx="160" cy="190" r="42" fill="var(--fa-soft)" />
        <circle cx="160" cy="178" r="16" fill="var(--fa-accent)" />
        <path d="M130 220c8-18 52-18 60 0" fill="var(--fa-accent)" opacity="0.7" />
        <rect x="230" y="160" width="130" height="12" rx="6" fill="var(--fa-ink)" opacity="0.85" />
        <rect x="230" y="188" width="100" height="10" rx="5" fill="var(--fa-line)" />
        <rect x="230" y="214" width="120" height="10" rx="5" fill="var(--fa-line)" />
        <rect x="230" y="250" width="80" height="28" rx="10" fill="var(--fa-accent)" />
      </g>
    </g>
  );
}

export function FeatureArt({
  variant,
  className,
  stats,
}: {
  variant: FeatureArtVariant;
  className?: string;
  stats?: { label: string; value: string | number }[];
}) {
  return (
    <ArtShell title={`${variant} illustration`} className={className}>
      <Scene variant={variant} stats={stats} />
    </ArtShell>
  );
}
