import { findEmployee } from "@/lib/data";
import {
  addPraiseComment,
  createPraise,
  listPraises,
  praisePeers,
  togglePraiseLike,
  type PraiseKind,
} from "@/lib/praise";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") === "department" ? "department" : "organization";
  const self = findEmployee(auth.user.employeeId);

  return jsonOk({
    data: listPraises(auth.user, scope, self?.department),
    peers: praisePeers(auth.user),
    department: self?.department ?? null,
    viewerId: auth.user.employeeId,
  });
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const action = String(body.action ?? "create");
  const self = findEmployee(auth.user.employeeId);

  try {
    if (action === "create") {
      createPraise(auth.user, {
        toId: String(body.toId ?? ""),
        body: String(body.body ?? ""),
        kind: body.kind as PraiseKind | undefined,
        tag: body.tag ? String(body.tag) : undefined,
        scope: body.scope === "department" ? "department" : "organization",
      });
    } else if (action === "like") {
      togglePraiseLike(auth.user, String(body.id ?? ""));
    } else if (action === "comment") {
      addPraiseComment(auth.user, String(body.id ?? ""), String(body.body ?? ""));
    } else {
      return jsonError(400, "INVALID_ACTION", "Unknown praise action.");
    }

    const scope = body.feedScope === "department" ? "department" : "organization";
    return jsonOk({
      message:
        action === "create"
          ? "Praise posted."
          : action === "like"
            ? "Reaction updated."
            : "Comment added.",
      data: listPraises(auth.user, scope, self?.department),
      peers: praisePeers(auth.user),
      department: self?.department ?? null,
      viewerId: auth.user.employeeId,
    });
  } catch (err) {
    return jsonError(400, "VALIDATION_ERROR", err instanceof Error ? err.message : "Request failed.");
  }
}
