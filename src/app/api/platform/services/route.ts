import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { isSuperAdmin, roleIdsOf } from "@/lib/permissions/engine";
import {
  listCompanyServiceMatrix,
  listPlatformServices,
  setCompanyService,
  type PlatformServiceId,
} from "@/lib/platform";

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can manage platform services.");
  }
  return jsonOk({
    services: listPlatformServices(),
    companies: listCompanyServiceMatrix(),
  });
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can manage platform services.");
  }

  let body: { companyId?: string; serviceId?: PlatformServiceId; enabled?: boolean };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    if (!body.companyId || !body.serviceId || typeof body.enabled !== "boolean") {
      throw new Error("companyId, serviceId, and enabled are required.");
    }
    const row = setCompanyService(
      body.companyId,
      body.serviceId,
      body.enabled,
      auth.user.name,
    );
    return jsonOk({
      company: row,
      companies: listCompanyServiceMatrix(),
      message: `${body.enabled ? "Enabled" : "Disabled"} for ${row.shortName}.`,
    });
  } catch (error) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      error instanceof Error ? error.message : "Unable to update service.",
    );
  }
}
