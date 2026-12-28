import {
  addActionItem,
  addGrowthGoal,
  addKra,
  agendaTemplates,
  assignSkill,
  createGrowthPlan,
  kraScopesFor,
  listAchievements,
  listActionItems,
  listGrowthPlans,
  listKras,
  listMeetings,
  listSkills,
  meetingParticipants,
  scheduleMeeting,
  skillCategories,
  skillNames,
  skillStats,
  toggleActionItem,
  toggleGrowthGoal,
  updateKra,
  updateMeeting,
  updateSkill,
} from "@/lib/performance";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const section = searchParams.get("section") ?? "kras";
  const scope = searchParams.get("scope") ?? "me";
  const status = searchParams.get("status") as "active" | "completed" | null;

  if (section === "kras") {
    const rows = listKras(auth.user, scope);
    return jsonOk({
      section,
      scope,
      scopes: kraScopesFor(auth.user),
      role: auth.user.role,
      roles: auth.user.roles,
      viewerName: auth.user.name,
      data: rows,
    });
  }

  if (section === "meetings") {
    const rows = listMeetings(auth.user);
    return jsonOk({
      section,
      role: auth.user.role,
      roles: auth.user.roles,
      viewerName: auth.user.name,
      data: {
        meetings: rows,
        actionItems: listActionItems(auth.user),
        templates: agendaTemplates,
        participants: meetingParticipants(auth.user),
      },
    });
  }

  if (section === "skills") {
    const mine = listSkills(auth.user, true);
    const team = listSkills(auth.user, false);
    return jsonOk({
      section,
      role: auth.user.role,
      roles: auth.user.roles,
      viewerName: auth.user.name,
      data: {
        skills: mine,
        teamSkills: team,
        stats: skillStats(mine),
        categories: skillCategories,
        catalog: skillNames,
      },
    });
  }

  if (section === "growth") {
    const active = listGrowthPlans(auth.user, "active");
    const completed = listGrowthPlans(auth.user, "completed");
    return jsonOk({
      section,
      role: auth.user.role,
      roles: auth.user.roles,
      viewerName: auth.user.name,
      data: {
        active,
        completed,
        achievements: listAchievements(auth.user),
        filter: status,
      },
    });
  }

  return jsonError(400, "INVALID_SECTION", "Unknown performance section.");
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const action = String(body.action ?? "");
  try {
    if (action === "add_kra") {
      const row = addKra(auth.user, {
        title: String(body.title ?? ""),
        description: body.description ? String(body.description) : undefined,
        weight: body.weight ? Number(body.weight) : undefined,
        employeeId: body.employeeId ? String(body.employeeId) : undefined,
      });
      return jsonOk({ message: "KRA added.", data: row });
    }
    if (action === "schedule_meeting") {
      const row = scheduleMeeting(auth.user, {
        participantId: String(body.participantId ?? ""),
        title: body.title ? String(body.title) : undefined,
        scheduledAt: String(body.scheduledAt ?? ""),
        durationMins: body.durationMins ? Number(body.durationMins) : undefined,
        type: body.type as "career" | "feedback" | "check_in" | undefined,
        agenda: body.agenda ? String(body.agenda) : undefined,
      });
      return jsonOk({ message: "1:1 scheduled.", data: row });
    }
    if (action === "add_action") {
      const row = addActionItem(auth.user, {
        meetingId: String(body.meetingId ?? ""),
        title: String(body.title ?? ""),
        dueDate: body.dueDate ? String(body.dueDate) : undefined,
      });
      return jsonOk({ message: "Action item added.", data: row });
    }
    if (action === "assign_skill") {
      const row = assignSkill(auth.user, {
        name: String(body.name ?? ""),
        category: body.category ? String(body.category) : undefined,
        rating: body.rating as 1 | 2 | 3 | undefined,
        employeeId: body.employeeId ? String(body.employeeId) : undefined,
      });
      return jsonOk({ message: "Skill assigned.", data: row });
    }
    if (action === "create_growth_plan") {
      const row = createGrowthPlan(auth.user, {
        title: body.title ? String(body.title) : undefined,
        period: body.period ? String(body.period) : undefined,
      });
      return jsonOk({ message: "Growth plan created.", data: row });
    }
    if (action === "add_growth_goal") {
      const row = addGrowthGoal(auth.user, {
        planId: String(body.planId ?? ""),
        title: String(body.title ?? ""),
      });
      return jsonOk({ message: "Learning goal added.", data: row });
    }
    return jsonError(400, "INVALID_ACTION", "Unknown performance action.");
  } catch (err) {
    return jsonError(400, "VALIDATION_ERROR", err instanceof Error ? err.message : "Request failed.");
  }
}

export async function PATCH(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const action = String(body.action ?? "");
  try {
    if (action === "update_kra") {
      const row = updateKra(auth.user, {
        id: String(body.id ?? ""),
        progress: typeof body.progress === "number" ? body.progress : undefined,
        status: body.status as "not_started" | "in_progress" | "at_risk" | "completed" | undefined,
        title: body.title ? String(body.title) : undefined,
      });
      return jsonOk({ message: "KRA updated.", data: row });
    }
    if (action === "update_meeting") {
      const row = updateMeeting(auth.user, {
        id: String(body.id ?? ""),
        status: body.status as "upcoming" | "pending" | "completed" | "cancelled" | undefined,
        notes: typeof body.notes === "string" ? body.notes : undefined,
      });
      return jsonOk({ message: "Meeting updated.", data: row });
    }
    if (action === "toggle_action") {
      const row = toggleActionItem(auth.user, String(body.id ?? ""));
      return jsonOk({ message: row.done ? "Marked done." : "Reopened.", data: row });
    }
    if (action === "update_skill") {
      const row = updateSkill(auth.user, {
        id: String(body.id ?? ""),
        rating: body.rating as 1 | 2 | 3 | undefined,
        approval: body.approval as "approved" | "pending" | "rejected" | undefined,
      });
      return jsonOk({ message: "Skill updated.", data: row });
    }
    if (action === "toggle_growth_goal") {
      const row = toggleGrowthGoal(auth.user, {
        planId: String(body.planId ?? ""),
        goalId: String(body.goalId ?? ""),
      });
      return jsonOk({ message: "Goal updated.", data: row });
    }
    return jsonError(400, "INVALID_ACTION", "Unknown performance action.");
  } catch (err) {
    return jsonError(400, "VALIDATION_ERROR", err instanceof Error ? err.message : "Request failed.");
  }
}
