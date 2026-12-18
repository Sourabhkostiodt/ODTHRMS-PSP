"use client";

import {
  FormEvent,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  ClipboardCheck,
  KeyRound,
  Phone,
  Scale,
  Shield,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { DEMO_OTP, DEMO_PASSWORD } from "@/lib/constants";
import { demoPhoneForEmail } from "@/lib/demo-login-phones";
import { ODT_LOGIN } from "@/lib/odt-people";
import { isValidMobile, normalizePhone } from "@/lib/phone";
import { homePathForRole, roleLabel } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { AuthUser, UserRole } from "@/lib/types";

type LoginMethod = "email" | "mobile";

type PortalOption = {
  id: string;
  slug: string;
  legalName: string;
  hubName: string;
  shortName: string;
  domain: string;
  location: string;
};

type PortalBrand = {
  short: string;
  product: string;
  hub: string;
  company: string;
  org: string;
};

type DemoPersona = {
  email: string;
  role: UserRole;
  roles: UserRole[];
  name: string;
  icon: typeof Shield;
  companySlug?: string;
};

type RoleGroup = "featured" | "all" | "hr" | "finance" | "people";

const ROLE_GROUPS: { id: RoleGroup; label: string; roles?: UserRole[] }[] = [
  { id: "featured", label: "Featured" },
  { id: "all", label: "All" },
  {
    id: "hr",
    label: "HR",
    roles: ["hr_head", "hr_manager", "hr_executive", "recruiter", "company_admin"],
  },
  {
    id: "finance",
    label: "Finance",
    roles: ["payroll_admin", "payroll_approver", "finance_manager"],
  },
  {
    id: "people",
    label: "Team",
    roles: ["department_head", "reporting_manager", "team_lead", "employee"],
  },
];

const FEATURED_ROLES: UserRole[] = [
  "super_admin",
  "company_admin",
  "hr_head",
  "payroll_admin",
  "reporting_manager",
  "employee",
  "team_lead",
];

const PORTAL_THEMES: Record<string, { from: string; via: string; to: string; accent: string }> = {
  default: { from: "#050505", via: "#1a1a1a", to: "#0a0a0a", accent: "#fb923c" },
  "orange-data-tech": { from: "#050505", via: "#171717", to: "#0a0a0a", accent: "#fdba74" },
  "northpeak-systems": { from: "#050505", via: "#141414", to: "#0a0a0a", accent: "#7dd3fc" },
  "brightwave-labs": { from: "#050505", via: "#1a1a1a", to: "#0a0a0a", accent: "#fbbf24" },
};

function persona(
  email: string,
  role: UserRole,
  roles: readonly string[],
  name: string,
  icon: typeof Shield,
  companySlug: string,
): DemoPersona {
  return { email, role, roles: [...roles] as UserRole[], name, icon, companySlug };
}

const ODT_USERS: DemoPersona[] = [
  persona(ODT_LOGIN.superAdmin.email, "super_admin", ODT_LOGIN.superAdmin.roles, ODT_LOGIN.superAdmin.name, KeyRound, "orange-data-tech"),
  persona(ODT_LOGIN.companyAdmin.email, "company_admin", ODT_LOGIN.companyAdmin.roles, ODT_LOGIN.companyAdmin.name, Briefcase, "orange-data-tech"),
  persona(ODT_LOGIN.hrHead.email, "hr_head", ODT_LOGIN.hrHead.roles, ODT_LOGIN.hrHead.name, Shield, "orange-data-tech"),
  persona(ODT_LOGIN.hrManager.email, "hr_manager", ODT_LOGIN.hrManager.roles, ODT_LOGIN.hrManager.name, Users, "orange-data-tech"),
  persona(ODT_LOGIN.hrExecutive.email, "hr_executive", ODT_LOGIN.hrExecutive.roles, ODT_LOGIN.hrExecutive.name, ClipboardCheck, "orange-data-tech"),
  persona(ODT_LOGIN.recruiter.email, "recruiter", ODT_LOGIN.recruiter.roles, ODT_LOGIN.recruiter.name, Users, "orange-data-tech"),
  persona(ODT_LOGIN.payrollAdmin.email, "payroll_admin", ODT_LOGIN.payrollAdmin.roles, ODT_LOGIN.payrollAdmin.name, Wallet, "orange-data-tech"),
  persona(ODT_LOGIN.payrollApprover.email, "payroll_approver", ODT_LOGIN.payrollApprover.roles, ODT_LOGIN.payrollApprover.name, Wallet, "orange-data-tech"),
  persona(ODT_LOGIN.financeManager.email, "finance_manager", ODT_LOGIN.financeManager.roles, ODT_LOGIN.financeManager.name, Wallet, "orange-data-tech"),
  persona(ODT_LOGIN.departmentHead.email, "department_head", ODT_LOGIN.departmentHead.roles, ODT_LOGIN.departmentHead.name, Briefcase, "orange-data-tech"),
  persona(ODT_LOGIN.manager.email, "reporting_manager", ODT_LOGIN.manager.roles, ODT_LOGIN.manager.name, Users, "orange-data-tech"),
  persona(ODT_LOGIN.teamLead.email, "team_lead", ODT_LOGIN.teamLead.roles, ODT_LOGIN.teamLead.name, Users, "orange-data-tech"),
  persona(ODT_LOGIN.swapmilKushwah.email, "company_admin", ODT_LOGIN.swapmilKushwah.roles, ODT_LOGIN.swapmilKushwah.name, Briefcase, "orange-data-tech"),
  persona(ODT_LOGIN.shashankChoker.email, "employee", ODT_LOGIN.shashankChoker.roles, ODT_LOGIN.shashankChoker.name, UserRound, "orange-data-tech"),
  persona(ODT_LOGIN.employee.email, "employee", ODT_LOGIN.employee.roles, ODT_LOGIN.employee.name, UserRound, "orange-data-tech"),
  persona(ODT_LOGIN.itAdmin.email, "it_admin", ODT_LOGIN.itAdmin.roles, ODT_LOGIN.itAdmin.name, KeyRound, "orange-data-tech"),
  persona(ODT_LOGIN.complianceOfficer.email, "compliance_officer", ODT_LOGIN.complianceOfficer.roles, ODT_LOGIN.complianceOfficer.name, Scale, "orange-data-tech"),
  persona(ODT_LOGIN.auditor.email, "auditor", ODT_LOGIN.auditor.roles, ODT_LOGIN.auditor.name, ClipboardCheck, "orange-data-tech"),
];

const TENANT_USERS: DemoPersona[] = [
  persona("kavya.deshmukh@northpeak.demo", "hr_head", ["hr_head"], "Kavya Deshmukh", Shield, "northpeak-systems"),
  persona("arjun.patil@northpeak.demo", "employee", ["employee"], "Arjun Patil", UserRound, "northpeak-systems"),
  persona("meera.iyer@brightwave.demo", "company_admin", ["company_admin"], "Meera Iyer", Briefcase, "brightwave-labs"),
  persona("rohan.shetty@brightwave.demo", "employee", ["employee"], "Rohan Shetty", UserRound, "brightwave-labs"),
];

const ALL_DEMO_USERS = [...ODT_USERS, ...TENANT_USERS];

const DEFAULT_BRAND: PortalBrand = {
  short: "Orange Star",
  product: "Orange Star HRMS",
  hub: "Orange Hub",
  company: "Orange Data Tech Pvt. Ltd.",
  org: "Orange Data Tech",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const companyParam = searchParams.get("company")?.trim() || "";

  const [brand, setBrand] = useState<PortalBrand>(DEFAULT_BRAND);
  const [options, setOptions] = useState<PortalOption[]>([]);
  const [activeCompany, setActiveCompany] = useState<PortalOption | null>(null);
  const [email, setEmail] = useState<string>(ODT_LOGIN.superAdmin.email);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("email");
  const [phone, setPhone] = useState(
    () => demoPhoneForEmail(ODT_LOGIN.superAdmin.email) ?? "",
  );
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [roleGroup, setRoleGroup] = useState<RoleGroup>("featured");
  const [selectedEmail, setSelectedEmail] = useState<string>(ODT_LOGIN.superAdmin.email);
  const [ready, setReady] = useState(false);
  const [pointer, setPointer] = useState({ x: 0.5, y: 0.5 });
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 30);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  function onStageMove(event: ReactMouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    setPointer({
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    });
  }

  function onStageClick(event: ReactMouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const id = Date.now();
    setRipples((current) => [
      ...current.slice(-4),
      {
        id,
        x: ((event.clientX - rect.left) / rect.width) * 100,
        y: ((event.clientY - rect.top) / rect.height) * 100,
      },
    ]);
    window.setTimeout(() => {
      setRipples((current) => current.filter((item) => item.id !== id));
    }, 900);
  }

  const parallax = {
    bgX: (pointer.x - 0.5) * -18,
    bgY: (pointer.y - 0.5) * -12,
    cardX: (pointer.x - 0.5) * 22,
    cardY: (pointer.y - 0.5) * 16,
    glowX: (pointer.x - 0.5) * 40,
    glowY: (pointer.y - 0.5) * 28,
  };

  useEffect(() => {
    let cancelled = false;
    async function loadPortal() {
      try {
        const query = companyParam ? `?company=${encodeURIComponent(companyParam)}` : "";
        const response = await apiFetch<{
          company: PortalOption | null;
          brand: PortalBrand;
          options: PortalOption[];
        }>(`/api/companies/portal${query}`);
        if (cancelled) return;
        setBrand(response.brand);
        setOptions(response.options);
        setActiveCompany(response.company);
        if (response.company) {
          const first = ALL_DEMO_USERS.find(
            (row) => row.companySlug === response.company?.slug,
          );
          if (first) {
            setEmail(first.email);
            setSelectedEmail(first.email);
          }
        }
      } catch {
        if (!cancelled) {
          setBrand(DEFAULT_BRAND);
          setActiveCompany(null);
        }
      }
    }
    void loadPortal();
    return () => {
      cancelled = true;
    };
  }, [companyParam]);

  const theme = PORTAL_THEMES[activeCompany?.slug ?? "default"] ?? PORTAL_THEMES.default;

  const companyUsers = useMemo(() => {
    if (!activeCompany) return ALL_DEMO_USERS;
    return ALL_DEMO_USERS.filter((row) => row.companySlug === activeCompany.slug);
  }, [activeCompany]);

  const demoUsers = useMemo(() => {
    const group = ROLE_GROUPS.find((row) => row.id === roleGroup);
    return companyUsers.filter((row) => {
      if (roleGroup === "featured") return FEATURED_ROLES.includes(row.role);
      if (group?.roles?.length) return group.roles.includes(row.role);
      return true;
    });
  }, [companyUsers, roleGroup]);

  const selected =
    demoUsers.find((row) => row.email === selectedEmail) ?? demoUsers[0] ?? null;

  useEffect(() => {
    if (!selected) return;
    if (!demoUsers.some((row) => row.email === selectedEmail)) {
      setSelectedEmail(selected.email);
      setEmail(selected.email);
    }
  }, [demoUsers, selected, selectedEmail]);

  function choosePersona(row: DemoPersona) {
    setSelectedEmail(row.email);
    setEmail(row.email);
    setPassword(DEMO_PASSWORD);
    const nextPhone = demoPhoneForEmail(row.email) ?? "";
    setPhone(nextPhone);
    setOtp("");
    setOtpSent(false);
    setDemoOtpHint(null);
    setError(null);
  }

  function goHome(user: AuthUser, homePath?: string) {
    const fallback = homePathForRole(user.role);
    const next = searchParams.get("next") || homePath || fallback;
    router.replace(next);
    router.refresh();
  }

  async function signIn(nextEmail: string, nextPassword = DEMO_PASSWORD) {
    setLoading(true);
    setError(null);
    setEmail(nextEmail);
    setPassword(nextPassword);
    setSelectedEmail(nextEmail);
    try {
      const response = await apiFetch<{ user: AuthUser; homePath?: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      goHome(response.user, response.homePath);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Unable to sign in. Use a demo account with password “password”.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function sendOtp() {
    setError(null);
    setDemoOtpHint(null);
    if (!isValidMobile(phone)) {
      setError("Enter a valid 10-digit Indian mobile number (starts with 6–9).");
      return;
    }
    setLoading(true);
    try {
      const response = await apiFetch<{
        message: string;
        demoOtp?: string;
        demoHint?: string;
        resendInSec?: number;
        phone?: string;
      }>("/api/auth/otp/send", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      if (response.phone) setPhone(response.phone);
      setOtpSent(true);
      setOtpCooldown(response.resendInSec ?? 30);
      setDemoOtpHint(response.demoHint ?? (response.demoOtp ? `Demo OTP: ${response.demoOtp}` : null));
      setOtp(response.demoOtp ?? DEMO_OTP);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Could not send OTP. Check the mobile number is registered.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtpLogin() {
    setError(null);
    if (!isValidMobile(phone)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    const code = otp.replace(/\D/g, "");
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit OTP.");
      return;
    }
    setLoading(true);
    try {
      const response = await apiFetch<{ user: AuthUser; homePath?: string }>(
        "/api/auth/otp/verify",
        {
          method: "POST",
          body: JSON.stringify({ phone, otp: code }),
        },
      );
      goHome(response.user, response.homePath);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "OTP verification failed. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loginMethod === "email") {
      await signIn(email, password);
      return;
    }
    if (!otpSent) {
      await sendOtp();
      return;
    }
    await verifyOtpLogin();
  }

  const stageStyle = {
    "--from": theme.from,
    "--via": theme.via,
    "--to": theme.to,
    "--accent": theme.accent,
  } as CSSProperties;

  return (
    <div
      className="relative min-h-screen overflow-hidden"
      style={stageStyle}
      onMouseMove={onStageMove}
      onClick={onStageClick}
    >
      <div className="absolute right-4 top-4 z-30 md:right-6 md:top-5" onClick={(e) => e.stopPropagation()}>
        <ThemeToggle
          className={cn(
            "h-9 w-9 rounded-full border border-white/20 bg-black/40 text-white shadow-sm backdrop-blur-md",
            "hover:bg-black/55 hover:text-orange-200",
            "dark:border-white/15 dark:bg-black/50 dark:text-stone-200 dark:hover:bg-black/70",
          )}
        />
      </div>

      {/* Complete office background + polished system widgets */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_20%,#3b2114_0%,#120c09_45%,#050505_100%)]"
          aria-hidden
        />
        <div
          className="login-bg-zoom absolute inset-[-6%] bg-cover bg-center transition-transform duration-300 ease-out will-change-transform"
          style={{
            backgroundImage: "url(/images/login-office-complete.jpg)",
            transform: `translate3d(${parallax.bgX}px, ${parallax.bgY}px, 0)`,
          }}
          aria-hidden
        />
        <div
          className="absolute inset-0 transition-[background] duration-700"
          style={{
            background: `linear-gradient(115deg, color-mix(in srgb, var(--from) 78%, transparent) 0%, color-mix(in srgb, var(--via) 55%, transparent) 48%, color-mix(in srgb, var(--to) 70%, transparent) 100%)`,
          }}
        />
        <div className="absolute inset-0 bg-black/25" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,transparent_0%,rgba(0,0,0,0.45)_75%)]" />

        <div
          className="pointer-events-none absolute h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{
            left: `${pointer.x * 100}%`,
            top: `${pointer.y * 100}%`,
            background: "color-mix(in srgb, var(--accent) 28%, transparent)",
            opacity: ready ? 0.45 : 0,
          }}
        />

        {/* Attendance widget */}
        <div
          className="login-float-a pointer-events-none absolute left-[5%] top-[16%] hidden w-[280px] rounded-2xl border border-white/20 bg-[#0a0a0a]/85 p-3.5 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:block"
          style={{
            transform: `translate3d(${parallax.cardX * 0.35}px, ${parallax.cardY * 0.3}px, 0)`,
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
                Attendance
              </p>
              <p className="mt-0.5 text-sm font-medium text-white">Today · Indore</p>
            </div>
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              94% present
            </span>
          </div>
          <div className="mt-3 flex h-16 items-end gap-1.5">
            {[42, 68, 55, 80, 72, 90, 64].map((height, index) => (
              <span
                key={height}
                className="flex-1 rounded-t-md bg-gradient-to-t from-orange-700/40 to-orange-300/90"
                style={{
                  height: `${height}%`,
                  animation: ready
                    ? `login-rise 600ms ease both ${180 + index * 60}ms`
                    : undefined,
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-white/40">
            <span>Mon</span>
            <span>Sun</span>
          </div>
        </div>

        {/* People widget */}
        <div
          className="login-float-b pointer-events-none absolute bottom-[12%] left-[8%] hidden w-[260px] rounded-2xl border border-white/20 bg-[#0a0a0a]/85 p-3.5 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:block"
          style={{
            transform: `translate3d(${parallax.cardX * -0.22}px, ${parallax.cardY * -0.28}px, 0)`,
            animationDelay: "0.8s",
          }}
        >
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
              LIVE ROSTER
            </p>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="login-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              Systems online
            </span>
          </div>
          <p className="mt-1 text-[10px] text-white/40">People · attendance · leave</p>
          <div className="mt-3 space-y-2">
            {[
              { name: "Shikha Somani", role: "HR Head", tone: "bg-amber-400" },
              { name: "Piyush Jain", role: "Payroll", tone: "bg-emerald-400" },
              { name: "Jeet Joshi", role: "Manager", tone: "bg-sky-400" },
            ].map((person) => (
              <div key={person.name} className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-stone-900",
                    person.tone,
                  )}
                >
                  {person.name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-white">
                    {person.name}
                  </span>
                  <span className="block text-[10px] text-white/45">{person.role}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Leave inbox widget */}
        <div
          className="login-float-a pointer-events-none absolute right-[6%] top-[18%] hidden w-[240px] rounded-2xl border border-white/20 bg-[#0a0a0a]/85 p-3.5 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl xl:block"
          style={{
            transform: `translate3d(${parallax.glowX * 0.35}px, ${parallax.glowY * 0.25}px, 0)`,
            animationDelay: "1.4s",
          }}
        >
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
            Needs approval
          </p>
          <div className="mt-3 space-y-2">
            <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-2">
              <p className="text-xs font-medium text-white">Casual leave</p>
              <p className="text-[10px] text-white/45">Sourabh · 2 days</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-2">
              <p className="text-xs font-medium text-white">WFH request</p>
              <p className="text-[10px] text-white/45">Neha · Tomorrow</p>
            </div>
          </div>
        </div>

        {ripples.map((ripple) => (
          <span
            key={ripple.id}
            className="pointer-events-none absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/35"
            style={{
              left: `${ripple.x}%`,
              top: `${ripple.y}%`,
              animation: "login-pulse-ring 900ms ease-out forwards",
            }}
          />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

      <div
        className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col justify-center gap-8 px-5 py-10 md:px-8 lg:flex-row lg:items-center lg:gap-16"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand */}
        <section
          className={cn("max-w-md shrink-0 lg:w-[42%]", ready && "login-rise")}
          style={{
            transform: `translate3d(${parallax.cardX * -0.08}px, ${parallax.cardY * -0.06}px, 0)`,
            transition: "transform 180ms ease-out",
          }}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-white/60">
            {brand.product}
          </p>
          <h1
            key={brand.hub}
            className="mt-3 text-4xl font-semibold tracking-tight text-white md:text-5xl"
            style={{ animation: ready ? "login-rise 700ms cubic-bezier(0.22, 1, 0.36, 1) both" : undefined }}
          >
            {brand.hub}
          </h1>
          <p className="mt-3 text-base text-white/85">{brand.company}</p>
          <p className="mt-3 text-sm leading-relaxed text-white/60">
            {activeCompany
              ? `${activeCompany.shortName} portal · @${activeCompany.domain}`
              : "Choose a company, pick a demo role, then enter."}
          </p>

          <div className="mt-5 flex flex-wrap gap-2 text-[11px] text-white/55">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 backdrop-blur">
              <span className="relative flex h-1.5 w-1.5">
                <span className="login-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              HR core live
            </span>
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 backdrop-blur">
              Multi-company ready
            </span>
          </div>

          <div className="mt-7 flex flex-wrap gap-2">
            <Link
              href="/login"
              className={cn(
                "login-chip rounded-full border px-3.5 py-1.5 text-xs font-medium transition duration-300",
                !activeCompany
                  ? "border-white bg-white text-stone-900"
                  : "border-white/25 text-white/80 hover:border-white/50 hover:bg-white/10 hover:text-white",
              )}
              style={{ animationDelay: "120ms" }}
            >
              All
            </Link>
            {options.map((option, index) => {
              const on = activeCompany?.slug === option.slug;
              return (
                <Link
                  key={option.id}
                  href={`/login?company=${option.slug}`}
                  className={cn(
                    "login-chip rounded-full border px-3.5 py-1.5 text-xs font-medium transition duration-300",
                    on
                      ? "border-white bg-white text-stone-900"
                      : "border-white/25 text-white/80 hover:border-white/50 hover:bg-white/10 hover:text-white",
                  )}
                  style={{ animationDelay: `${160 + index * 60}ms` }}
                >
                  {option.shortName}
                </Link>
              );
            })}
          </div>
        </section>

        {/* Sign-in panel */}
        <section
          className={cn("w-full max-w-md lg:ml-auto", ready && "login-rise")}
          style={{
            animationDelay: "140ms",
            transform: `translate3d(${parallax.cardX * 0.12}px, ${parallax.cardY * 0.1}px, 0)`,
            transition: "transform 180ms ease-out",
          }}
        >
          <div className="rounded-3xl border border-white/15 bg-black/45 p-5 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)] backdrop-blur-xl transition duration-500 hover:border-white/25 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-white">Sign in</h2>
              <p className="text-[11px] text-white/45">
                Password <span className="text-white/75">{DEMO_PASSWORD}</span>
              </p>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {ROLE_GROUPS.map((group, index) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setRoleGroup(group.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-medium transition duration-300",
                    roleGroup === group.id
                      ? "bg-white text-stone-900"
                      : "bg-white/5 text-white/55 hover:bg-white/10 hover:text-white",
                  )}
                  style={
                    ready
                      ? { animation: `login-chip 480ms ease both`, animationDelay: `${200 + index * 40}ms` }
                      : undefined
                  }
                >
                  {group.label}
                </button>
              ))}
            </div>

            <div className="mt-3 max-h-40 space-y-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {demoUsers.map((row, index) => {
                const Icon = row.icon;
                const on = selected?.email === row.email;
                const mobile = demoPhoneForEmail(row.email);
                return (
                  <button
                    key={row.email}
                    type="button"
                    onClick={() => choosePersona(row)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition duration-300",
                      on
                        ? "scale-[1.01] bg-white text-stone-900 shadow-[0_8px_24px_-12px_rgba(255,255,255,0.55)]"
                        : "text-white/75 hover:translate-x-0.5 hover:bg-white/10 hover:text-white",
                    )}
                    style={
                      ready
                        ? {
                            animation: "login-chip 500ms cubic-bezier(0.22, 1, 0.36, 1) both",
                            animationDelay: `${240 + Math.min(index, 6) * 35}ms`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition",
                        on ? "bg-stone-900 text-white" : "bg-white/10",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{row.name}</span>
                      <span
                        className={cn(
                          "block truncate text-[11px]",
                          on ? "text-stone-500" : "text-white/40",
                        )}
                      >
                        {roleLabel(row.role)}
                        {mobile ? ` · ${mobile}` : ""}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <form className="mt-4 space-y-3 border-t border-white/10 pt-4" onSubmit={onSubmit}>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod("email");
                    setError(null);
                  }}
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs font-medium transition",
                    loginMethod === "email"
                      ? "bg-white text-stone-900"
                      : "text-white/65 hover:bg-white/10 hover:text-white",
                  )}
                >
                  Email
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod("mobile");
                    setError(null);
                  }}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition",
                    loginMethod === "mobile"
                      ? "bg-white text-stone-900"
                      : "text-white/65 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <Phone className="h-3.5 w-3.5" />
                  Mobile OTP
                </button>
              </div>

              {loginMethod === "email" ? (
                <>
                  <label className="block">
                    <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-white/40">
                      Email
                    </span>
                    <Input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="h-10 border-white/12 bg-white/5 text-white transition focus-visible:ring-[color:var(--accent)]"
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-white/40">
                      Password
                    </span>
                    <Input
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="h-10 border-white/12 bg-white/5 text-white transition focus-visible:ring-[color:var(--accent)]"
                      required
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-white/40">
                      Mobile number
                    </span>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      placeholder="10-digit Indian mobile"
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        setOtpSent(false);
                        setDemoOtpHint(null);
                        setOtp("");
                      }}
                      className="h-10 border-white/12 bg-white/5 text-white transition focus-visible:ring-[color:var(--accent)]"
                      required
                    />
                    {normalizePhone(phone) ? (
                      <span className="mt-1 block text-[10px] text-emerald-300/80">
                        Looks valid
                      </span>
                    ) : phone.trim() ? (
                      <span className="mt-1 block text-[10px] text-amber-200/80">
                        Use 10 digits starting with 6–9
                      </span>
                    ) : null}
                  </label>

                  {otpSent ? (
                    <label className="block">
                      <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-white/40">
                        One-time password
                      </span>
                      <Input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="6-digit OTP"
                        value={otp}
                        onChange={(event) =>
                          setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        className="h-10 border-white/12 bg-white/5 tracking-[0.35em] text-white transition focus-visible:ring-[color:var(--accent)]"
                        required
                      />
                    </label>
                  ) : null}

                  {demoOtpHint ? (
                    <p className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
                      {demoOtpHint}
                    </p>
                  ) : (
                    <p className="text-[11px] text-white/40">
                      Demo tip: OTP is shown after send. You can also use{" "}
                      <span className="text-white/70">{DEMO_OTP}</span>.
                    </p>
                  )}

                  {otpSent ? (
                    <button
                      type="button"
                      disabled={loading || otpCooldown > 0}
                      onClick={() => void sendOtp()}
                      className="text-left text-[11px] text-orange-200/90 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {otpCooldown > 0 ? `Resend OTP in ${otpCooldown}s` : "Resend OTP"}
                    </button>
                  ) : null}
                </>
              )}

              {error ? (
                <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={loading}
                className="group h-11 w-full rounded-xl bg-orange-600 text-white transition hover:bg-orange-500 hover:shadow-[0_0_0_4px_rgba(251,146,60,0.25)]"
              >
                {loading ? (
                  loginMethod === "mobile" && !otpSent ? (
                    "Sending OTP…"
                  ) : (
                    "Signing in…"
                  )
                ) : (
                  <span className="inline-flex items-center gap-2">
                    {loginMethod === "mobile"
                      ? otpSent
                        ? `Verify & enter ${brand.hub}`
                        : "Send OTP"
                      : `Enter ${brand.hub}`}
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                )}
              </Button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#050505] text-sm text-white/60">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
