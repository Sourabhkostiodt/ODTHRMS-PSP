/** Tenant display settings that apply across all roles in the shell / profile. */

export type DisplaySettings = {
  showPrimaryRole: boolean;
  showExtraRoleCount: boolean;
  showAllRolesInProfile: boolean;
  showDepartmentLocation: boolean;
  showEmployeeCode: boolean;
  showEmailInProfile: boolean;
  showRbacBadge: boolean;
  showThemeToggle: boolean;
  headerProductLabel: boolean;
};

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  showPrimaryRole: true,
  showExtraRoleCount: true,
  showAllRolesInProfile: true,
  showDepartmentLocation: true,
  showEmployeeCode: true,
  showEmailInProfile: true,
  showRbacBadge: true,
  showThemeToggle: true,
  headerProductLabel: true,
};

let settings: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS };

export function snapshotDisplaySettings(): DisplaySettings {
  return { ...settings };
}

export function restoreDisplaySettings(next: DisplaySettings) {
  settings = { ...DEFAULT_DISPLAY_SETTINGS, ...next };
}

export function getDisplaySettings(): DisplaySettings {
  return { ...settings };
}

export function updateDisplaySettings(
  patch: Partial<DisplaySettings>,
): DisplaySettings {
  settings = { ...settings, ...patch };
  return getDisplaySettings();
}

export const DISPLAY_SETTING_FIELDS: {
  key: keyof DisplaySettings;
  label: string;
  help: string;
}[] = [
  {
    key: "showPrimaryRole",
    label: "Primary role under name",
    help: "Show the highest-ranked role next to the profile avatar.",
  },
  {
    key: "showExtraRoleCount",
    label: "Extra role count (+N)",
    help: "When a user has multiple roles, show +N beside the primary role.",
  },
  {
    key: "showAllRolesInProfile",
    label: "List all roles in profile menu",
    help: "Expand the full RBAC role list when opening the profile menu.",
  },
  {
    key: "showDepartmentLocation",
    label: "Department · location in header",
    help: "Show department and location under the product name.",
  },
  {
    key: "showEmployeeCode",
    label: "Employee code in profile",
    help: "Show ODT employee code in the profile menu.",
  },
  {
    key: "showEmailInProfile",
    label: "Email in profile menu",
    help: "Show work email under the user name in the menu.",
  },
  {
    key: "showRbacBadge",
    label: "Demo RBAC badge",
    help: "Show the Demo RBAC chip in the header (click opens profile).",
  },
  {
    key: "showThemeToggle",
    label: "Theme toggle",
    help: "Show the light or dark control. Each signed-in person keeps their own mode.",
  },
  {
    key: "headerProductLabel",
    label: "Product label in header",
    help: "Kept for saved settings. The header now shows department and location once.",
  },
];
