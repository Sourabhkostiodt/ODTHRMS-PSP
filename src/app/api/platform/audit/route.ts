import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { isSuperAdmin, roleIdsOf } from "@/lib/permissions/engine";
import { listAuditEvents } from "@/lib/platform";

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can view platform audit.");
  }
  return jsonOk({ data: listAuditEvents() });
}
