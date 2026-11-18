import { attendanceByEmployee } from "@/lib/data";
import { jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const employeeId =
    searchParams.get("employeeId") ?? auth.user.employeeId;

  const summary =
    attendanceByEmployee[employeeId] ??
    attendanceByEmployee[auth.user.employeeId] ??
    attendanceByEmployee["emp-003"];

  return jsonOk({
    data: summary,
    meta: {
      monthLabel: "March 2026",
      timezone: "Asia/Kolkata",
    },
  });
}