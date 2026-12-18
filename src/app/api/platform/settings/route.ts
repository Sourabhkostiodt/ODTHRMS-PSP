import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { isSuperAdmin, roleIdsOf } from "@/lib/permissions/engine";
import {
  getPlatformSettings,
  updatePlatformSettings,
  type PlatformSettings,
} from "@/lib/platform";

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can open platform settings.");
  }
  return jsonOk({ settings: getPlatformSettings() });
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can update platform settings.");
  }

  let body: Partial<PlatformSettings>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const settings = updatePlatformSettings(
    {
      seatPriceInr:
        typeof body.seatPriceInr === "number" ? body.seatPriceInr : undefined,
      baseFeeInr: typeof body.baseFeeInr === "number" ? body.baseFeeInr : undefined,
      defaultBillingCycle: body.defaultBillingCycle,
      maintenanceMode:
        typeof body.maintenanceMode === "boolean" ? body.maintenanceMode : undefined,
      allowNewTrials:
        typeof body.allowNewTrials === "boolean" ? body.allowNewTrials : undefined,
      supportEmail: body.supportEmail?.trim() || undefined,
    },
    auth.user.name,
  );

  return jsonOk({
    settings,
    message: "Platform settings saved.",
  });
}
