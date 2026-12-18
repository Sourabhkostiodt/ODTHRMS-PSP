import { ODT_PEOPLE } from "@/lib/odt-people";
import { seedPhoneFromSerial } from "@/lib/phone";

/** Tenant seed mobiles (must stay in sync with data.ts tenantSeeds). */
const TENANT_PHONES: Record<string, string> = {
  "kavya.deshmukh@northpeak.demo": "+91 98700 11001",
  "arjun.patil@northpeak.demo": "+91 98700 11002",
  "meera.iyer@brightwave.demo": "+91 98800 22001",
  "rohan.shetty@brightwave.demo": "+91 98800 22002",
};

/** Resolve the registered demo mobile for a login email (client-safe). */
export function demoPhoneForEmail(email: string): string | null {
  const key = email.trim().toLowerCase();
  if (TENANT_PHONES[key]) return TENANT_PHONES[key];

  const person = ODT_PEOPLE.find((row) => row.email.toLowerCase() === key);
  if (!person) return null;
  const serial = Number(person.code.replace(/\D/g, "")) || 1000;
  return seedPhoneFromSerial(serial);
}
