/** Indian mobile helpers for OTP login. */

const MOBILE_RE = /^[6-9]\d{9}$/;

/** Digits only; strips +91 / 91 / 0 prefix to a 10-digit mobile when possible. */
export function normalizePhone(input: string): string | null {
  const raw = input.replace(/[^\d]/g, "");
  if (!raw) return null;

  let digits = raw;
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!MOBILE_RE.test(digits)) return null;
  return digits;
}

export function isValidMobile(input: string): boolean {
  return normalizePhone(input) !== null;
}

/** Display form: +91 98765 43210 */
export function formatPhone(input: string): string {
  const digits = normalizePhone(input);
  if (!digits) return input.trim();
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

/** Mask for UI: +91 98••• ••210 */
export function maskPhone(input: string): string {
  const digits = normalizePhone(input);
  if (!digits) return "••••••••••";
  return `+91 ${digits.slice(0, 2)}••• ••${digits.slice(8)}`;
}

/** Stable demo seed phone from employee code serial (matches roster seeding). */
export function seedPhoneFromSerial(serial: number): string {
  const mid = String(700 + (serial % 100)).padStart(3, "0");
  const last = String(10000 + (serial % 8000)).slice(-5);
  return `+91 98${mid} ${last}`;
}

export function phonesMatch(a: string, b: string): boolean {
  const left = normalizePhone(a);
  const right = normalizePhone(b);
  return Boolean(left && right && left === right);
}
