import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import {
  DISPLAY_SETTING_FIELDS,
  getDisplaySettings,
  updateDisplaySettings,
  type DisplaySettings,
} from "@/lib/display-settings";
import { getPlatformSettings } from "@/lib/platform";
import { isSuperAdminRole, userCan } from "@/lib/roles";

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  return jsonOk({
    data: getDisplaySettings(),
    meta: {
      fields: DISPLAY_SETTING_FIELDS,
      canConfigure:
        isSuperAdminRole(auth.user.role, auth.user.roles) ||
        userCan(auth.user, "administration", "configure"),
      maintenanceMode: getPlatformSettings().maintenanceMode,
      supportEmail: getPlatformSettings().supportEmail,
    },
  });
}

export async function PATCH(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const canConfigure =
    isSuperAdminRole(auth.user.role, auth.user.roles) ||
    userCan(auth.user, "administration", "configure");
  if (!canConfigure) {
    return jsonError(
      403,
      "FORBIDDEN",
      "Only Super Admin (or Administration configure) can change display settings.",
    );
  }

  let body: Partial<DisplaySettings>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const allowed = Object.fromEntries(
    DISPLAY_SETTING_FIELDS.map((field) => [field.key, true]),
  ) as Record<keyof DisplaySettings, boolean>;

  const patch: Partial<DisplaySettings> = {};
  for (const [key, value] of Object.entries(body) as [keyof DisplaySettings, unknown][]) {
    if (allowed[key] && typeof value === "boolean") {
      patch[key] = value;
    }
  }

  return jsonOk({
    data: updateDisplaySettings(patch),
    message: "Display settings updated for all roles.",
  });
}
