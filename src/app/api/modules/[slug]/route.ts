import { jsonError, jsonOk, requireUser, requireWritableUser, simulateLatency } from "@/lib/api";
import { isWorkModule, modulePayload, runModuleAction } from "@/lib/modules";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { slug } = await context.params;
  if (!isWorkModule(slug)) {
    return jsonError(404, "NOT_FOUND", "Module not found.");
  }

  try {
    return jsonOk({ slug, ...modulePayload(auth.user, slug) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load this module.";
    const status = message.includes("not part of your roles") ? 403 : 400;
    return jsonError(status, status === 403 ? "FORBIDDEN" : "MODULE_ERROR", message);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  await simulateLatency(40);
  const auth = await requireWritableUser();
  if (auth.error) return auth.error;

  const { slug } = await context.params;
  if (!isWorkModule(slug)) {
    return jsonError(404, "NOT_FOUND", "Module not found.");
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonError(400, "INVALID_JSON", "Request body must be JSON.");

  try {
    return jsonOk({ slug, ...runModuleAction(auth.user, slug, body), message: "Saved." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this change.";
    const status = message.includes("permission") || message.includes("not part of your roles") ? 403 : 400;
    return jsonError(status, status === 403 ? "FORBIDDEN" : "VALIDATION_ERROR", message);
  }
}
