import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { ensureDatabase } from "@/lib/db-sync";
import { sendDemoOtp } from "@/lib/otp-demo";
import { isDemoLoginEnabled } from "@/lib/session";

export async function POST(request: Request) {
  await simulateLatency(40);
  if (!isDemoLoginEnabled()) {
    return jsonError(410, "OTP_LOGIN_DISABLED", "Mobile OTP login is disabled until a verified SMS provider is configured.");
  }
  await ensureDatabase();
  const body = (await request.json().catch(() => null)) as { phone?: string } | null;
  try {
    return jsonOk(sendDemoOtp(body?.phone ?? ""));
  } catch (error) {
    return jsonError(400, "OTP_SEND_FAILED", error instanceof Error ? error.message : "Could not send the OTP.");
  }
}
