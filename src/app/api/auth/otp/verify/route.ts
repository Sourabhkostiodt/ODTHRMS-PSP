import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { findAccountByPhone } from "@/lib/data";
import { verifyOtp } from "@/lib/otp";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { homePathForRole } from "@/lib/roles";
import { setSessionCookie } from "@/lib/session";
import { findManagedAccountByPhone } from "@/lib/users";

export async function POST(request: Request) {
  await simulateLatency(180);

  let body: { phone?: string; otp?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  const phoneRaw = body.phone?.trim() ?? "";
  const otp = body.otp?.trim() ?? "";

  if (!normalizePhone(phoneRaw)) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Enter a valid 10-digit Indian mobile number.",
    );
  }
  if (!/^\d{6}$/.test(otp.replace(/\D/g, ""))) {
    return jsonError(400, "VALIDATION_ERROR", "Enter the 6-digit OTP.");
  }

  const user =
    findAccountByPhone(phoneRaw) ?? findManagedAccountByPhone(phoneRaw);
  if (!user) {
    return jsonError(
      404,
      "PHONE_NOT_REGISTERED",
      "This mobile number is not registered.",
    );
  }

  const checked = verifyOtp(phoneRaw, otp);
  if (!checked.ok) {
    const status =
      checked.code === "OTP_LOCKED" || checked.code === "OTP_EXPIRED" ? 401 : 401;
    return jsonError(status, checked.code, checked.error);
  }

  const sessionUser = {
    ...user,
    phone: user.phone || formatPhone(phoneRaw),
  };

  const response = jsonOk({
    user: sessionUser,
    homePath: homePathForRole(sessionUser.role),
    message: "Signed in with mobile OTP.",
  });
  setSessionCookie(response, sessionUser);
  return response;
}
