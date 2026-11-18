import { payslips } from "@/lib/data";
import { jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") ?? "mine";

  let rows = payslips;
  if (scope === "mine" || auth.user.role === "employee") {
    rows = rows.filter((item) => item.employeeId === auth.user.employeeId);
  }

  const latest = rows[0] ?? null;

  return jsonOk({
    data: rows,
    latest,
    meta: {
      note: "Sample payroll summaries for demo purposes only.",
      currency: "INR",
    },
  });
}