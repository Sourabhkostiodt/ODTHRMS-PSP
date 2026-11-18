import { findEmployee } from "@/lib/data";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const employee = findEmployee(id);
  if (!employee) {
    return jsonError(404, "NOT_FOUND", "Employee not found.");
  }

  return jsonOk({ data: employee });
}