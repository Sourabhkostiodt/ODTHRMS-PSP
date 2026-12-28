import { asOfDate } from "@/lib/clock";
import { addHoliday, holidays, holidaysForCompany } from "@/lib/data";
import { jsonError, jsonOk, requireUser, requireWritableUser, simulateLatency } from "@/lib/api";
import { rebuildPayslips } from "@/lib/payroll";
import { isHrStaff, roleIdsOf } from "@/lib/permissions/engine";
import { userCan } from "@/lib/roles";
import { isPlatformViewer, viewerCompanyId } from "@/lib/tenant";
import type { Holiday } from "@/lib/types";

function canManageHolidays(user: Parameters<typeof userCan>[0]) {
  const roles = roleIdsOf(user);
  return userCan(user, "leave", "configure") || userCan(user, "leave", "edit") || isHrStaff(roles);
}

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const data = isPlatformViewer(auth.user)
    ? [...holidays].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
    : holidaysForCompany(viewerCompanyId(auth.user));

  return jsonOk({
    data,
    meta: { asOf: asOfDate(), canManage: canManageHolidays(auth.user) },
  });
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requireWritableUser();
  if (auth.error) return auth.error;
  if (!canManageHolidays(auth.user)) {
    return jsonError(403, "FORBIDDEN", "Only HR can add a holiday.");
  }

  const body = (await request.json().catch(() => null)) as {
    date?: string;
    name?: string;
    type?: Holiday["type"];
    location?: string;
  } | null;

  try {
    const holiday = addHoliday({
      companyId: viewerCompanyId(auth.user),
      date: body?.date ?? "",
      name: body?.name ?? "",
      type: body?.type ?? "optional",
      location: body?.location,
    });
    rebuildPayslips();
    return jsonOk({
      data: holidaysForCompany(viewerCompanyId(auth.user)),
      holiday,
      message: "Holiday added.",
    });
  } catch (error) {
    return jsonError(
      400,
      "HOLIDAY_SAVE_FAILED",
      error instanceof Error ? error.message : "Could not add the holiday.",
    );
  }
}
