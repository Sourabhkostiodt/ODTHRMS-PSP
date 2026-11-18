import { jsonOk, simulateLatency } from "@/lib/api";
import { clearSessionCookie } from "@/lib/session";

export async function POST() {
  await simulateLatency(60);
  const response = jsonOk({ message: "Signed out." });
  clearSessionCookie(response);
  return response;
}