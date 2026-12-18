import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import {
  companyPeople,
  companyStats,
  findCompany,
  pricingForEmployees,
  updateCompany,
  type BillingCycle,
} from "@/lib/companies";
import { demoAccounts, employees } from "@/lib/data";
import { isSuperAdmin, roleIdsOf } from "@/lib/permissions/engine";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can view company details.");
  }

  const { id } = await params;
  const company = findCompany(id);
  if (!company) {
    return jsonError(404, "NOT_FOUND", "Company not found.");
  }

  const people = companyPeople(company.id, employees, demoAccounts);
  const stats =
    companyStats(employees, demoAccounts).find((row) => row.id === company.id) ?? null;
  const billing =
    stats?.billing ?? pricingForEmployees(people.employees.length, company.billingCycle);

  return jsonOk({
    company: {
      ...company,
      employeeCount: people.employees.length,
      userCount: people.users.length,
      adminName: stats?.adminName ?? null,
      billing,
    },
    employees: people.employees,
    users: people.users,
  });
}

export async function PATCH(request: Request, { params }: Params) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!isSuperAdmin(roleIdsOf(auth.user))) {
    return jsonError(403, "FORBIDDEN", "Only Super Admin can edit companies.");
  }

  const { id } = await params;
  let body: {
    legalName?: string;
    shortName?: string;
    hubName?: string;
    domain?: string;
    location?: string;
    gstNumber?: string;
    billingCycle?: BillingCycle;
    status?: "active" | "trial" | "suspended";
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    const company = updateCompany(id, body);
    const stats = companyStats(employees, demoAccounts);
    return jsonOk({
      company,
      data: stats,
      meta: {
        totals: {
          companies: stats.length,
          employees: stats.reduce((sum, row) => sum + row.employeeCount, 0),
          users: stats.reduce((sum, row) => sum + row.userCount, 0),
          activeCompanies: stats.filter((row) => row.status === "active").length,
          monthlyRevenueInr: stats.reduce((sum, row) => sum + row.billing.monthlyTotalInr, 0),
          annualRevenueInr: stats.reduce((sum, row) => sum + row.billing.annualTotalInr, 0),
        },
      },
      message: `${company.legalName} updated. Portal title “${company.hubName}” · GST ${company.gstNumber || "—"} · ${company.billingCycle} billing.`,
    });
  } catch (error) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      error instanceof Error ? error.message : "Unable to update company.",
    );
  }
}
