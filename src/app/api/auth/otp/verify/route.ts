import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { ensureDatabase } from "@/lib/db-sync";
import { verifyDemoOtp } from "@/lib/otp-demo";
import { homePathForUser } from "@/lib/roles";
import { isDemoLoginEnabled, setDemoSessionCookie } from "@/lib/session";

export async function POST(request: Request) {
  await simulateLatency(40);
  if (!isDemoLoginEnabled()) {
    return jsonError(410, "OTP_LOGIN_DISABLED", "Mobile OTP login is disabled until a verified SMS provider is configured.");
  }
  await ensureDatabase();
  const body = (await request.json().catch(() => null)) as { phone?: string; code?: string } | null;
  try {
    const user = verifyDemoOtp(body?.phone ?? "", body?.code ?? "");
    const response = await jsonOk({
      user,
      homePath: homePathForUser(user),
      message: "Signed in successfully.",
    });
    setDemoSessionCookie(response, user);
    return response;
  } catch (error) {
    return jsonError(400, "OTP_VERIFY_FAILED", error instanceof Error ? error.message : "Could not verify the OTP.");
  }
}
