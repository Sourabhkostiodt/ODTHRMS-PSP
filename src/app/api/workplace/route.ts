import { jsonError, jsonOk, requireUser, requireWritableUser, simulateLatency } from "@/lib/api";
import { rebuildPayslips } from "@/lib/payroll";
import { form16For, runWorkplaceAction, workplacePayload } from "@/lib/workplace";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { searchParams } = new URL(request.url);
  if (searchParams.get("form16") === "1") {
    try {
      return jsonOk({ text: form16For(auth.user, searchParams.get("employeeId") ?? auth.user.employeeId) });
    } catch (error) {
      return jsonError(400, "FORM16_FAILED", error instanceof Error ? error.message : "Could not build Form 16.");
    }
  }
  return jsonOk(await workplacePayload(auth.user));
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireWritableUser();
  if (auth.error) return auth.error;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body?.action) return jsonError(400, "INVALID_BODY", "Action is required.");
  try {
    const message = await runWorkplaceAction(auth.user, body);
    if (["decide_overtime", "decide_loan", "verify_tax", "settle_exit", "accept_offer", "decide_encash"].includes(String(body.action))) {
      rebuildPayslips();
    }
    return jsonOk({ ...(await workplacePayload(auth.user)), message });
  } catch (error) {
    return jsonError(400, "WORKPLACE_FAILED", error instanceof Error ? error.message : "Could not save.");
  }
}
