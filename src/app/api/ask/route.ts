import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { answerWorkplaceQuestion } from "@/lib/workplace";

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const body = (await request.json().catch(() => null)) as { question?: string } | null;
  try {
    return jsonOk(await answerWorkplaceQuestion(auth.user, body?.question ?? ""));
  } catch (error) {
    return jsonError(400, "ASK_FAILED", error instanceof Error ? error.message : "Could not answer.");
  }
}
