import { jsonError } from "@/lib/api";

export function POST() {
  return jsonError(410, "OTP_LOGIN_DISABLED", "Mobile OTP login is disabled until a verified SMS provider is configured.");
}
