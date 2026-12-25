import { asOfDate } from "@/lib/clock";
import { holidays } from "@/lib/data";
import { jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  return jsonOk({
    data: holidays,
    meta: { asOf: asOfDate() },
  });
}
