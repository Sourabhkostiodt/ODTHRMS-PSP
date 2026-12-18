"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, LogOut, Settings, Shield, UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/client-api";
import type { DisplaySettings } from "@/lib/display-settings";
import { canManageUsers, roleIdsOf } from "@/lib/permissions/engine";
import { roleLabel } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { AuthUser, Employee } from "@/lib/types";

export function UserProfileMenu({
  user,
  employee,
  settings,
  compact = false,
  tenantName,
  showRbacHint = false,
}: {
  user: AuthUser;
  employee: Employee | null;
  settings: DisplaySettings;
  compact?: boolean;
  tenantName?: string;
  showRbacHint?: boolean;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const initials =
    employee?.avatarInitials ??
    user.name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  const extraCount = Math.max(0, user.roles.length - 1);
  const roleLine = [
    settings.showPrimaryRole ? roleLabel(user.role) : null,
    settings.showExtraRoleCount && extraCount > 0 ? `+${extraCount}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const showUsersAdmin = canManageUsers(roleIdsOf(user));

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center gap-2 rounded-xl border border-transparent px-1 py-1 text-left transition",
            "hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/80",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600/40",
            compact ? "w-full px-1.5" : "max-w-[11rem] xl:max-w-[13rem]",
          )}
          aria-label="Open profile menu"
        >
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <span className={cn("min-w-0 flex-1", !compact && "hidden lg:block")}>
            <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {user.name.split(" ")[0]}
            </span>
            {roleLine ? (
              <span className="block truncate text-xs font-light text-slate-500 dark:text-slate-400">
                {roleLine}
              </span>
            ) : null}
          </span>
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500", !compact && "hidden lg:block")} />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>
          <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
            {user.name}
          </span>
          {settings.showEmailInProfile ? (
            <span className="mt-0.5 block truncate text-xs font-normal text-slate-500 dark:text-slate-400">
              {user.email}
            </span>
          ) : null}
          {settings.showEmployeeCode && employee ? (
            <span className="mt-0.5 block text-xs font-normal text-slate-500 dark:text-slate-400">
              {employee.employeeCode}
              {employee.designation ? ` · ${employee.designation}` : ""}
            </span>
          ) : null}
          {tenantName ? (
            <span className="mt-1 inline-flex rounded-md bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-orange-800 dark:bg-orange-950/50 dark:text-orange-200">
              {tenantName}
            </span>
          ) : null}
          {showRbacHint ? (
            <span className="mt-1 block text-[10px] font-normal uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
              Demo RBAC
            </span>
          ) : null}
        </DropdownMenuLabel>

        {settings.showAllRolesInProfile ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-orange-600" />
              Demo RBAC · assigned roles
            </DropdownMenuLabel>
            <div className="max-h-40 space-y-1 overflow-y-auto px-1.5 pb-1">
              {user.roles.map((role) => (
                <div
                  key={role}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-xs",
                    role === user.role
                      ? "bg-orange-50 text-orange-900 dark:bg-orange-950/50 dark:text-orange-100"
                      : "text-slate-600 dark:text-slate-300",
                  )}
                >
                  <span className="font-medium">{roleLabel(role)}</span>
                  {role === user.role ? (
                    <span className="ml-1 text-[10px] uppercase tracking-wide opacity-70">
                      primary
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        ) : null}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserRound className="h-4 w-4" />
            My profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings className="h-4 w-4" />
            Settings
          </Link>
        </DropdownMenuItem>
        {showUsersAdmin ? (
          <DropdownMenuItem asChild>
            <Link href="/users">
              <Shield className="h-4 w-4" />
              Users & roles
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signingOut}
          onSelect={(event) => {
            event.preventDefault();
            void handleSignOut();
          }}
          className="text-rose-700 focus:bg-rose-50 dark:text-rose-300 dark:focus:bg-rose-950/40"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? "Signing out…" : "Log out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function useDisplaySettings() {
  const [settings, setSettings] = useState<DisplaySettings | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ data: DisplaySettings }>("/api/settings")
      .then((response) => {
        if (!cancelled) setSettings(response.data);
      })
      .catch(() => {
        if (!cancelled) setSettings(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return settings;
}
