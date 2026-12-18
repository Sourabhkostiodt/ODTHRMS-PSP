import { DEMO_OTP } from "@/lib/constants";
import { normalizePhone } from "@/lib/phone";

export { DEMO_OTP };

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_SENDS_PER_WINDOW = 5;
const SEND_WINDOW_MS = 10 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

type OtpRecord = {
  code: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  sendCount: number;
  windowStartedAt: number;
};

const store = new Map<string, OtpRecord>();

function randomOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export type SendOtpResult =
  | {
      ok: true;
      otp: string;
      expiresInSec: number;
      resendInSec: number;
    }
  | { ok: false; error: string; code: string };

export type VerifyOtpResult =
  | { ok: true }
  | { ok: false; error: string; code: string };

export function issueOtp(phoneInput: string): SendOtpResult {
  const phone = normalizePhone(phoneInput);
  if (!phone) {
    return {
      ok: false,
      code: "INVALID_PHONE",
      error: "Enter a valid 10-digit Indian mobile number.",
    };
  }

  const now = Date.now();
  const existing = store.get(phone);

  if (existing) {
    const sinceWindow = now - existing.windowStartedAt;
    if (sinceWindow > SEND_WINDOW_MS) {
      existing.sendCount = 0;
      existing.windowStartedAt = now;
    }
    if (existing.sendCount >= MAX_SENDS_PER_WINDOW) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        error: "Too many OTP requests. Try again in a few minutes.",
      };
    }
    const wait = RESEND_COOLDOWN_MS - (now - existing.lastSentAt);
    if (wait > 0) {
      return {
        ok: false,
        code: "COOLDOWN",
        error: `Wait ${Math.ceil(wait / 1000)}s before requesting another OTP.`,
      };
    }
  }

  const code = randomOtp();
  const record: OtpRecord = {
    code,
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: now,
    sendCount: (existing?.sendCount ?? 0) + 1,
    windowStartedAt: existing?.windowStartedAt ?? now,
  };
  store.set(phone, record);

  return {
    ok: true,
    otp: code,
    expiresInSec: Math.floor(OTP_TTL_MS / 1000),
    resendInSec: Math.floor(RESEND_COOLDOWN_MS / 1000),
  };
}

export function verifyOtp(phoneInput: string, otpInput: string): VerifyOtpResult {
  const phone = normalizePhone(phoneInput);
  if (!phone) {
    return {
      ok: false,
      code: "INVALID_PHONE",
      error: "Enter a valid 10-digit Indian mobile number.",
    };
  }

  const otp = otpInput.replace(/\D/g, "").trim();
  if (!/^\d{6}$/.test(otp)) {
    return {
      ok: false,
      code: "INVALID_OTP",
      error: "OTP must be a 6-digit code.",
    };
  }

  // Demo convenience code always works when a session was requested for the phone.
  const record = store.get(phone);
  if (!record) {
    // Still allow DEMO_OTP if phone is registered — issue was never sent.
    if (otp === DEMO_OTP) {
      return { ok: true };
    }
    return {
      ok: false,
      code: "OTP_NOT_FOUND",
      error: "Request an OTP first, then enter the code.",
    };
  }

  if (Date.now() > record.expiresAt) {
    store.delete(phone);
    return {
      ok: false,
      code: "OTP_EXPIRED",
      error: "OTP expired. Request a new code.",
    };
  }

  if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
    store.delete(phone);
    return {
      ok: false,
      code: "OTP_LOCKED",
      error: "Too many incorrect attempts. Request a new OTP.",
    };
  }

  const match = otp === record.code || otp === DEMO_OTP;
  if (!match) {
    record.attempts += 1;
    store.set(phone, record);
    const left = MAX_VERIFY_ATTEMPTS - record.attempts;
    return {
      ok: false,
      code: "OTP_MISMATCH",
      error:
        left > 0
          ? `Incorrect OTP. ${left} attempt${left === 1 ? "" : "s"} left.`
          : "Too many incorrect attempts. Request a new OTP.",
    };
  }

  store.delete(phone);
  return { ok: true };
}

export function clearOtp(phoneInput: string) {
  const phone = normalizePhone(phoneInput);
  if (phone) store.delete(phone);
}
