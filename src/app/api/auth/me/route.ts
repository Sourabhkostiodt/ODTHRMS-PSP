import { findEmployee } from "@/lib/data";
import { jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { getDemoHint } from "@/lib/session";

export async function GET() {
  await simulateLatency(80);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const employee = findEmployee(auth.user.employeeId);

  return jsonOk({
    user: auth.user,
    employee,
    demoAccounts: getDemoHint(),
  });
}