"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type SyntheticEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { clearThemeUser, prepareThemeUser, ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiRequestError, switchSession } from "@/lib/client-api";
import { homePathForUser, roleLabel } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/lib/types";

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

type AuthMode = "sign_in" | "create_account";

type DemoUsersResponse = {
  enabled: boolean;
  password: string | null;
  users: { email: string; name: string; role: string; roles: string[]; companyId: string }[];
};

const PORTAL_THEMES: Record<string, { from: string; via: string; to: string; accent: string }> = {
  default: { from: "#050505", via: "#1a1a1a", to: "#0a0a0a", accent: "#fb923c" },
  "orange-data-tech": { from: "#050505", via: "#171717", to: "#0a0a0a", accent: "#fdba74" },
  "northpeak-systems": { from: "#050505", via: "#141414", to: "#0a0a0a", accent: "#7dd3fc" },
  "brightwave-labs": { from: "#050505", via: "#1a1a1a", to: "#0a0a0a", accent: "#fbbf24" },
};

const DEFAULT_BRAND: PortalBrand = {
  short: "Orange Star",
  product: "Orange Star HRMS",
  hub: "Orange Hub",
  company: "Orange Data Tech Pvt. Ltd.",
  org: "Orange Data Tech",
};

function LoginForm() {
  const searchParams = useSearchParams();
  const companyParam = searchParams.get("company")?.trim() || "";

  const [brand, setBrand] = useState<PortalBrand>(DEFAULT_BRAND);
  const [options, setOptions] = useState<PortalOption[]>([]);
  const [activeCompany, setActiveCompany] = useState<PortalOption | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("sign_in");
  const [showOtp, setShowOtp] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const demoRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demo, setDemo] = useState<DemoUsersResponse | null>(null);
  const [ready, setReady] = useState(false);
  const [pointer, setPointer] = useState({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 30);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (showDemo) demoRef.current?.scrollIntoView({ block: "nearest" });
  }, [showDemo]);

  useEffect(() => {
    if (window.location.hostname === "0.0.0.0" || window.location.hostname === "::") {
      const next = new URL(window.location.href);
      next.hostname = "localhost";
      window.location.replace(next.toString());
    }
  }, []);

  useEffect(() => {
    const sso = searchParams.get("sso");
    if (sso === "unavailable") setError("Company Google sign-in is not configured. Use your HRMS email and password.");
    else if (sso === "unlinked") setError("That Google account is not linked to an HRMS login.");
    else if (sso === "failed") setError("Company Google sign-in did not finish. Try again or use your password.");
  }, [searchParams]);

  function onStageMove(event: ReactMouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    setPointer({
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    });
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
    clearThemeUser();
  }, []);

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

  useEffect(() => {
    let cancelled = false;
    async function loadDemoUsers() {
      try {
        const response = await apiFetch<DemoUsersResponse>("/api/auth/demo-users");
        if (!cancelled && response.enabled) setDemo(response);
      } catch {
        /* demo login is optional */
      }
    }
    void loadDemoUsers();
    return () => {
      cancelled = true;
    };
  }, []);

  const demoUsers = (demo?.users ?? []).filter(
    (user) => !activeCompany || user.companyId === activeCompany.id,
  );

  const theme = PORTAL_THEMES[activeCompany?.slug ?? "default"] ?? PORTAL_THEMES.default;

  function goHome(user: AuthUser, homePath?: string) {
    prepareThemeUser(user.id);
    const fallback = homePathForUser(user);
    const next = searchParams.get("next") || homePath || fallback;
    switchSession(next);
  }

  async function signIn(nextEmail: string, nextPassword = password) {
    setLoading(true);
    setError(null);
    setEmail(nextEmail);
    setPassword(nextPassword);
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
          : "Unable to sign in. Check your account and try again.",
      );
      setLoading(false);
    }
  }

  async function onSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    if (authMode === "create_account") {
      try {
        const response = await apiFetch<{ message: string }>("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        setAuthMode("sign_in");
        setPassword("");
        setError(response.message);
      } catch (err) {
        setError(err instanceof ApiRequestError ? err.message : "Could not create account.");
      } finally {
        setLoading(false);
      }
      return;
    }
    setLoading(false);
    await signIn(email, password);
  }

  const stageStyle = {
    "--from": theme.from,
    "--via": theme.via,
    "--to": theme.to,
    "--accent": theme.accent,
  } as CSSProperties;

  return (
    <div
      className="relative h-dvh overflow-hidden"
      style={stageStyle}
      onMouseMove={onStageMove}
    >
      <div className="absolute right-4 top-4 z-30 md:right-6 md:top-5">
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
              {" "}Systems online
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

      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

      <div
        className="relative z-10 mx-auto flex h-full min-h-0 max-w-5xl flex-col justify-center gap-2 px-4 py-2 md:px-8 lg:flex-row lg:items-center lg:gap-10 lg:py-6"
      >
        {/* Brand */}
        <section
          className={cn("max-w-md shrink-0 lg:flex lg:w-[42%] lg:flex-col lg:justify-center", ready && "login-rise")}
          style={{
            transform: `translate3d(${parallax.cardX * -0.08}px, ${parallax.cardY * -0.06}px, 0)`,
            transition: "transform 180ms ease-out",
          }}
        >
          <h1
            key={activeCompany ? brand.hub : brand.product}
            className="text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-5xl"
            style={{ animation: ready ? "login-rise 700ms cubic-bezier(0.22, 1, 0.36, 1) both" : undefined }}
          >
            {activeCompany ? brand.hub : brand.product}
          </h1>
          {activeCompany ? (
            <p className="mt-1 text-sm text-white/85 sm:text-base">
              {brand.company}
              <span className="text-white/50"> · @{activeCompany.domain}</span>
            </p>
          ) : (
            <p className="mt-1 text-sm leading-relaxed text-white/60">
              Sign in with your company account.
            </p>
          )}

          <div className="mt-4 hidden flex-wrap gap-2 text-[11px] text-white/55 lg:mt-5 lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 backdrop-blur">
              <span className="relative flex h-1.5 w-1.5">
                <span className="login-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              {" "}HR core live
            </span>
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 backdrop-blur">
              Multi-company ready
            </span>
          </div>

          <div className="mt-2 flex flex-wrap gap-2 lg:mt-7">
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
          className={cn("flex min-h-0 w-full max-w-md flex-1 flex-col lg:ml-auto lg:max-h-[calc(100dvh-3rem)] lg:flex-none", ready && "login-rise")}
          style={{
            animationDelay: "140ms",
            transform: `translate3d(${parallax.cardX * 0.12}px, ${parallax.cardY * 0.1}px, 0)`,
            transition: "transform 180ms ease-out",
          }}
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-3xl border border-white/15 bg-black/45 p-3 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)] backdrop-blur-xl transition duration-500 hover:border-white/25 sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-white">
                {authMode === "sign_in" ? "Sign in" : "Activate your account"}
              </h2>
              <p className="hidden text-[11px] text-white/45 sm:block">Secure company access</p>
            </div>

            <p className="mt-1 hidden text-xs leading-relaxed text-white/55 lg:block">
              Use a confirmed email linked to an active employee record.
            </p>

            <form className="mt-2 shrink-0 space-y-1.5 border-t border-white/10 pt-2" onSubmit={onSubmit}>
                  <label className="block">
                    <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-white/40">
                      Email
                    </span>
                    <Input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="h-9 border-white/12 bg-white/5 text-white transition focus-visible:ring-[color:var(--accent)]"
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
                      className="h-9 border-white/12 bg-white/5 text-white transition focus-visible:ring-[color:var(--accent)]"
                      minLength={authMode === "create_account" ? 12 : undefined}
                      required
                    />
                  </label>

              {error ? (
                <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={loading}
                className="group h-10 w-full rounded-xl bg-orange-600 text-white transition hover:bg-orange-500 hover:shadow-[0_0_0_4px_rgba(251,146,60,0.25)]"
              >
                {loading ? (
                  "Checking account…"
                ) : (
                  <span className="inline-flex items-center gap-2">
                    {authMode === "sign_in" ? (activeCompany ? `Enter ${brand.hub}` : "Sign in") : "Create account"}
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                )}
              </Button>
              <a
                href="/api/auth/sso"
                className="block w-full text-center text-[11px] text-orange-200 underline-offset-4 hover:underline"
              >
                Continue with company Google sign-in
              </a>
              {demo?.enabled && authMode === "sign_in" ? (
                showOtp ? (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">Mobile OTP</p>
                      <button
                        type="button"
                        className="text-[11px] text-orange-200 underline-offset-4 hover:underline"
                        onClick={() => setShowOtp(false)}
                      >
                        Hide
                      </button>
                    </div>
                    <Input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="10-digit mobile"
                      className="h-10 border-white/12 bg-white/5 text-white"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading}
                      className="w-full border-white/20 bg-transparent text-white hover:bg-white/10"
                      onClick={() => {
                        setLoading(true);
                        setError(null);
                        void apiFetch<{ demoCode?: string; phone: string; message: string }>("/api/auth/otp/send", {
                          method: "POST",
                          body: JSON.stringify({ phone }),
                        })
                          .then((response) => setOtpHint(`${response.message} ${response.phone}${response.demoCode ? ` · OTP ${response.demoCode}` : ""}`))
                          .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Could not send the OTP."))
                          .finally(() => setLoading(false));
                      }}
                    >
                      Send OTP
                    </Button>
                    <Input
                      value={otp}
                      onChange={(event) => setOtp(event.target.value)}
                      placeholder="OTP"
                      className="h-10 border-white/12 bg-white/5 text-white"
                    />
                    <Button
                      type="button"
                      disabled={loading}
                      className="w-full"
                      onClick={() => {
                        setLoading(true);
                        setError(null);
                        void apiFetch<{ user: AuthUser; homePath?: string }>("/api/auth/otp/verify", {
                          method: "POST",
                          body: JSON.stringify({ phone, code: otp }),
                        })
                          .then((response) => goHome(response.user, response.homePath))
                          .catch((err) => {
                            setError(err instanceof ApiRequestError ? err.message : "Could not verify the OTP.");
                            setLoading(false);
                          });
                      }}
                    >
                      Sign in with OTP
                    </Button>
                    {otpHint ? <p className="text-[11px] text-white/60">{otpHint}</p> : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowOtp(true)}
                    className="w-full text-center text-[11px] text-orange-200 underline-offset-4 hover:underline"
                  >
                    Sign in with mobile OTP
                  </button>
                )
              ) : null}
              <a href="/careers" className="block w-full text-center text-[11px] text-orange-200 underline-offset-4 hover:underline">
                Open career page
              </a>
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "sign_in" ? "create_account" : "sign_in");
                  setError(null);
                }}
                className="w-full text-center text-[11px] text-orange-200 underline-offset-4 hover:underline"
              >
                {authMode === "sign_in" ? "Activate an existing HRMS account" : "Back to sign in"}
              </button>
            </form>

            {demo && demoUsers.length > 0 ? (
              <div ref={demoRef} className="mt-2 flex shrink-0 flex-col border-t border-white/10 pt-2">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 text-left"
                  onClick={() => setShowDemo((open) => !open)}
                >
                  <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">
                    Demo users
                  </span>
                  <span className="text-[11px] text-orange-200">
                    {showDemo ? "Hide" : `Show ${demoUsers.length}`}
                  </span>
                </button>
                {showDemo ? (
                  <>
                    <p className="mt-2 text-[11px] text-white/45">
                      Password: <span className="font-medium text-white/80">{demo.password}</span>
                    </p>
                    <ul className="mt-2 max-h-36 shrink-0 space-y-1 overflow-y-auto pr-1">
                      {demoUsers.map((user) => (
                        <li key={user.email}>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => void signIn(user.email, demo.password ?? "")}
                            className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-white/30 hover:bg-white/10 disabled:opacity-60"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-medium text-white">{user.name}</span>
                              <span className="block truncate text-[11px] text-white/45">{user.email}</span>
                            </span>
                            <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-orange-200">
                              {user.roles.map(roleLabel).join(" + ")}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            ) : null}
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
