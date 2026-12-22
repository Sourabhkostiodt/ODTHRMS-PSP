import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import {
  canSeeMyTeam,
  isHrStaff,
  isManagerLike,
  isSuperAdmin,
  roleIdsOf,
} from "@/lib/permissions/engine";
import { buildTeamRows, normalizeTeamMonth } from "@/lib/team-demo";
import { viewerCompanyId } from "@/lib/tenant";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const roleIds = roleIdsOf(auth.user);
  if (!canSeeMyTeam(roleIds)) {
    return jsonError(403, "FORBIDDEN", "You do not have access to My Team.");
  }

  const url = new URL(request.url);
  const month = normalizeTeamMonth(url.searchParams.get("month"));
  const team = buildTeamRows(month, viewerCompanyId(auth.user));

  const scope =
    isSuperAdmin(roleIds) || isHrStaff(roleIds)
      ? { label: "Peers", kind: "company" as const }
      : isManagerLike(roleIds)
        ? { label: "Peers", kind: "reports" as const }
        : { label: "Peers", kind: "peers" as const };

  return jsonOk({
    data: {
      month: team.month,
      monthLabel: team.monthLabel,
      asOf: team.asOf,
      days: team.days,
      canPrev: team.canPrev,
      canNext: team.canNext,
      rows: team.peerRows,
      calendarRows: team.calendarRows,
      role: auth.user.role,
      scope,
      viewerName: auth.user.name,
      summary: team.summary,
      leaveByDay: team.leaveByDay,
    },
  });
}
