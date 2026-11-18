import {
  leaveBalancesByEmployee,
  leaveRequests,
} from "@/lib/data";
import { jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") ?? "team";
  const status = searchParams.get("status");

  let requests = leaveRequests;
  if (scope === "mine") {
    requests = requests.filter(
      (item) => item.employeeId === auth.user.employeeId,
    );
  }
  if (status) {
    requests = requests.filter((item) => item.status === status);
  }

  const balances =
    leaveBalancesByEmployee[auth.user.employeeId] ??
    leaveBalancesByEmployee["emp-003"];

  return jsonOk({
    balances,
    requests,
    meta: {
      pendingCount: leaveRequests.filter((item) => item.status === "pending")
        .length,
    },
  });
}