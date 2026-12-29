"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarRange,
  ClipboardList,
  CreditCard,
  FileStack,
  Gift,
  Headset,
  LayoutDashboard,
  Menu,
  Network,
  Package,
  Scale,
  Settings,
  Settings2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
  Users,
  UsersRound,
  Wallet,
  Workflow,
  X,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CommandSearch } from "@/components/command-search";
import { DatabaseStatus } from "@/components/database-status";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { UserProfileMenu, useDisplaySettings } from "@/components/user-profile-menu";
import { apiFetch } from "@/lib/client-api";
import { companyForUser, portalBrand } from "@/lib/companies";
import { DEFAULT_DISPLAY_SETTINGS } from "@/lib/display-settings";
import { can, navItemsFor, roleIdsOf } from "@/lib/permissions/engine";
import { canAccessPath } from "@/lib/permissions/routes";
import { homePathForUser, roleLabel } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { AuthUser, Employee } from "@/lib/types";

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  workspace: UserRound,
  people: Users,
  recruitment: Briefcase,
  onboarding: ClipboardList,
  attendance: Timer,
  leave: CalendarRange,
  payroll: Wallet,
  expenses: Wallet,
  performance: Target,
  learning: BookOpen,
  assets: Package,
  helpdesk: Headset,
  engagement: Gift,
  reports: BarChart3,
  compliance: Scale,
  workflows: Workflow,
  administration: Settings2,
  audit: Shield,
  team: UsersRound,
  org: Network,
  documents: FileStack,
  "finance-self": Wallet,
  holidays: CalendarRange,
  "workplace-plus": Briefcase,
  companies: Building2,
  "platform-services": Sparkles,
  "platform-billing": CreditCard,
  "platform-audit": Shield,
  "platform-settings": SlidersHorizontal,
};

export function AppShell({
  user,
  employee,
  children,
}: {
  readonly user: AuthUser;
  readonly employee: Employee | null;
  readonly children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [maintenance, setMaintenance] = useState<{ on: boolean; email: string } | null>(null);
  const loadedSettings = useDisplaySettings();
  const settings = loadedSettings ?? DEFAULT_DISPLAY_SETTINGS;
  const roleIds = roleIdsOf(user);
  const visibleNav = useMemo(() => navItemsFor(roleIdsOf(user)), [user]);
  const roleNames = roleIds.map((role) => roleLabel(role));
  const allowed = canAccessPath(pathname, user);
  const tenant = useMemo(() => companyForUser(user), [user]);
  const brand = useMemo(() => portalBrand(tenant), [tenant]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ meta?: { maintenanceMode?: boolean; supportEmail?: string } }>("/api/settings")
      .then((response) => {
        if (!cancelled) {
          setMaintenance({
            on: Boolean(response.meta?.maintenanceMode),
            email: response.meta?.supportEmail || "support",
          });
        }
      })
      .catch(() => {
        if (!cancelled) setMaintenance(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  let headerSubtitle = brand.hub;
  if (settings.showDepartmentLocation && employee) {
    headerSubtitle = `${employee.department} · ${employee.location}`;
  }

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
      {visibleNav.map((item) => {
        const Icon = ICONS[item.id] ?? Building2;
        const matchers = item.match ?? [item.href];
        const active = matchers.some(
          (href) => pathname === href || pathname.startsWith(`${href}/`),
        );
        return (
          <Link
            key={`${item.id}-${item.href}`}
            href={item.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-light transition-colors",
              active
                ? "bg-orange-700 font-medium text-white shadow-sm dark:bg-orange-700 dark:shadow-none"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-neutral-800 dark:hover:text-slate-100",
            )}
            title={item.comingSoon ? "Scaffolded module" : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const canOpenSettings =
    can(roleIds, "administration", "configure") || roleIds.includes("super_admin");

  const sidebarFooter = canOpenSettings ? (
    <div className="border-t border-slate-200/80 p-4 dark:border-neutral-800">
      <Link
        href="/settings"
        onClick={() => setOpen(false)}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-light transition-colors",
          pathname.startsWith("/settings")
            ? "bg-orange-800 font-medium text-white dark:bg-orange-700"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-neutral-800 dark:hover:text-slate-100",
        )}
      >
        <Settings className="h-4 w-4" />
        Settings
      </Link>
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#f1f5f9_52%,#eef2f7_100%)] dark:bg-[linear-gradient(180deg,#050505_0%,#0a0a0a_48%,#111111_100%)]">
      <div className="flex min-h-screen w-full">
        <aside className="no-print hidden w-60 shrink-0 border-r border-slate-200/80 bg-white/90 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95 md:flex md:flex-col">
          <div className="border-b border-slate-200/80 px-5 py-5 dark:border-neutral-800">
            <p className="text-xs font-light uppercase tracking-[0.22em] text-slate-500 dark:text-orange-300">
              {brand.short}
            </p>
            <h1 className="mt-1 text-lg font-light tracking-wide text-slate-900 dark:text-slate-100">
              {brand.hub}
            </h1>
            <p className="mt-1 text-xs font-light text-slate-500 dark:text-slate-400">
              {tenant.legalName}
            </p>
            <div className="mt-3 flex flex-wrap gap-1">
              {roleNames.map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-medium text-orange-800 dark:border-orange-900 dark:bg-orange-950/50 dark:text-orange-200"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
          {nav}
          {sidebarFooter}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90 lg:gap-6 lg:px-5">
            <div className="flex min-w-0 shrink-0 items-center gap-3 sm:max-w-[14rem] lg:max-w-[16rem]">
              <Button
                variant="outline"
                size="icon"
                className="md:hidden"
                onClick={() => setOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </Button>
              <div className="min-w-0">
                {settings.headerProductLabel ? (
                  <p className="text-xs font-light uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                    {brand.product}
                  </p>
                ) : null}
                <p className="truncate text-sm font-light text-slate-800 dark:text-slate-200">
                  {headerSubtitle}
                </p>
              </div>
            </div>

            <div className="mx-auto hidden min-w-0 flex-1 justify-center md:flex">
              <CommandSearch role={user.role} roles={user.roles} />
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <DatabaseStatus />
              <div className="flex items-center gap-1 rounded-xl border border-slate-200/70 bg-slate-50/80 p-1 dark:border-neutral-800 dark:bg-neutral-900/70">
                <NotificationBell />
                {settings.showThemeToggle ? <ThemeToggle /> : null}
              </div>
              <UserProfileMenu
                user={user}
                employee={employee}
                settings={settings}
                tenantName={tenant.shortName}
                showRbacHint={settings.showRbacBadge}
              />
            </div>
          </header>

          <main className="w-full flex-1 px-4 py-5 lg:px-5 lg:py-6">
            {maintenance?.on ? (
              <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
                Maintenance mode is on. Forms are paused until Super Admin turns it off. Support: {maintenance.email}
              </p>
            ) : null}
            {allowed ? (
              children
            ) : (
              <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">This page is not part of your roles</p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  You are signed in as {roleNames.join(" + ") || "a user"}. Open a page from the menu on the left.
                </p>
                <Link
                  href={homePathForUser(user)}
                  className="mt-4 inline-flex rounded-lg bg-orange-700 px-3 py-2 text-sm text-white"
                >
                  Go to your home page
                </Link>
              </div>
            )}
          </main>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            className="absolute inset-0 bg-slate-900/40"
            aria-label="Close navigation overlay"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-white shadow-xl dark:bg-neutral-950">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-neutral-800">
              <div>
                <p className="text-xs font-light uppercase tracking-[0.22em] text-orange-700 dark:text-orange-300">
                  {brand.short}
                </p>
                <p className="text-sm font-light text-slate-900 dark:text-slate-100">{brand.hub}</p>
                <p className="text-xs font-light text-slate-500 dark:text-slate-400">{tenant.legalName}</p>
                <p className="mt-1 text-[11px] font-medium text-orange-800 dark:text-orange-200">
                  {roleNames.join(" + ")}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="border-b border-slate-200 px-3 py-3 dark:border-neutral-800">
              <UserProfileMenu
                user={user}
                employee={employee}
                settings={settings}
                compact
                tenantName={tenant.shortName}
                showRbacHint={settings.showRbacBadge}
              />
            </div>
            {nav}
            {sidebarFooter}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
