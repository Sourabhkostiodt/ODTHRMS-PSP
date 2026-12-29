import { findEmployee } from "@/lib/data";
import { maskPhone, normalizePhone } from "@/lib/phone";
import { isDemoLoginEnabled } from "@/lib/session";
import { findManagedAccountByPhone } from "@/lib/users";
import type { AuthUser } from "@/lib/types";

type Challenge = { code: string; expires: number; attempts: number };

const challenges = new Map<string, Challenge>();

function requireDemoOtp() {
  if (!isDemoLoginEnabled()) {
    throw new Error("Mobile OTP login is disabled until a verified SMS provider is configured.");
  }
}

export function sendDemoOtp(phoneInput: string) {
  requireDemoOtp();
  const phone = normalizePhone(phoneInput);
  if (!phone) throw new Error("Enter a valid 10-digit mobile number.");
  const account = findManagedAccountByPhone(phone);
  if (!account) throw new Error("No HRMS login is linked to that mobile.");
  if (findEmployee(account.employeeId)?.status === "exited") {
    throw new Error("This person has left the company and cannot sign in.");
  }
  const code = String(100000 + Math.floor(Math.random() * 900000));
  challenges.set(phone, { code, expires: Date.now() + 5 * 60 * 1000, attempts: 0 });
  return {
    phone: maskPhone(phone),
    expiresIn: 300,
    demoCode: code,
    message: "Demo OTP generated. SMS is not sent while demo login is on.",
  };
}

export function verifyDemoOtp(phoneInput: string, codeInput: string): AuthUser {
  requireDemoOtp();
  const phone = normalizePhone(phoneInput);
  const code = codeInput.trim();
  if (!phone) throw new Error("Enter a valid 10-digit mobile number.");
  const challenge = challenges.get(phone);
  if (!challenge || challenge.expires < Date.now()) {
    challenges.delete(phone);
    throw new Error("Request a new OTP.");
  }
  challenge.attempts += 1;
  if (challenge.attempts > 5) {
    challenges.delete(phone);
    throw new Error("Too many attempts. Request a new OTP.");
  }
  if (challenge.code !== code) throw new Error("The OTP is incorrect.");
  challenges.delete(phone);
  const account = findManagedAccountByPhone(phone);
  if (!account) throw new Error("No HRMS login is linked to that mobile.");
  if (findEmployee(account.employeeId)?.status === "exited") {
    throw new Error("This person has left the company and cannot sign in.");
  }
  return account;
}
