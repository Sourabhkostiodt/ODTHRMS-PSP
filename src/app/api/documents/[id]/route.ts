import { getDocumentFor } from "@/lib/documents";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const doc = getDocumentFor(auth.user, id);
  if (!doc) {
    return jsonError(404, "NOT_FOUND", "Document not found or you do not have access.");
  }

  return jsonOk({ data: doc });
}
