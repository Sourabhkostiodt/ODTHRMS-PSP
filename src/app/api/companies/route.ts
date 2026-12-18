import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import {
  companyStats,
  createCompany,
  listCompanies,
  platformTotals,
} from "@/lib/companies";
import { demoAccounts, employees } from "@/lib/data";
import { isSuperAdmin, roleIdsOf } from "@/lib/permissions/engine";

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can manage companies.");
  }

  const stats = companyStats(employees, demoAccounts);
  return jsonOk({
    data: stats,
    meta: {
      totals: platformTotals(stats),
      companies: listCompanies().length,
    },
  });
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can add companies.");
  }

  let body: {
    legalName?: string;
    shortName?: string;
    hubName?: string;
    domain?: string;
    location?: string;
    gstNumber?: string;
    billingCycle?: "monthly" | "quarterly" | "yearly";
    status?: "active" | "trial" | "suspended";
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    const company = createCompany({
      legalName: body.legalName ?? "",
      shortName: body.shortName,
      hubName: body.hubName,
      domain: body.domain,
      location: body.location,
      gstNumber: body.gstNumber,
      billingCycle: body.billingCycle,
      status: body.status,
    });
    const stats = companyStats(employees, demoAccounts);
    return jsonOk({
      company,
      data: stats,
      meta: { totals: platformTotals(stats) },
      message: `${company.legalName} added. Portal label: ${company.hubName}.`,
    });
  } catch (error) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      error instanceof Error ? error.message : "Unable to create company.",
    );
  }
}
