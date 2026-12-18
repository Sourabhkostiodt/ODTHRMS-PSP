import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { findAccountByPhone } from "@/lib/data";
import { DEMO_OTP, issueOtp } from "@/lib/otp";
import { formatPhone, maskPhone, normalizePhone } from "@/lib/phone";
import { findManagedAccountByPhone } from "@/lib/users";

export async function POST(request: Request) {
  await simulateLatency(180);

  let body: { phone?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const phoneRaw = body.phone?.trim() ?? "";
  if (!normalizePhone(phoneRaw)) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Enter a valid 10-digit Indian mobile number (starts with 6–9).",
    );
  }

  const user =
    findAccountByPhone(phoneRaw) ?? findManagedAccountByPhone(phoneRaw);
  if (!user) {
    return jsonError(
      404,
      "PHONE_NOT_REGISTERED",
      "This mobile number is not registered. Ask HR to add your number first.",
    );
  }

  const issued = issueOtp(phoneRaw);
  if (!issued.ok) {
    const status = issued.code === "RATE_LIMITED" || issued.code === "COOLDOWN" ? 429 : 400;
    return jsonError(status, issued.code, issued.error);
  }

  return jsonOk({
    message: `OTP sent to ${maskPhone(phoneRaw)}.`,
    phone: formatPhone(phoneRaw),
    maskedPhone: maskPhone(phoneRaw),
    expiresInSec: issued.expiresInSec,
    resendInSec: issued.resendInSec,
    /** Demo only — real SMS would not return the code. */
    demoOtp: issued.otp,
    demoHint: `Demo OTP: ${issued.otp} (or always use ${DEMO_OTP})`,
    userName: user.name,
  });
}
