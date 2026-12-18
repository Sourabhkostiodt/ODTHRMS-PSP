import type { AuthUser, Employee } from "@/lib/types";

export const DEFAULT_COMPANY_ID = "co-odt";

export type BillingCycle = "monthly" | "quarterly" | "yearly";

export type TenantCompany = {
  id: string;
  slug: string;
  /** Short brand shown in sidebar / header chip */
  shortName: string;
  /** Legal / display company name */
  legalName: string;
  /** Portal product label / company title, e.g. "OrangeHRM" */
  hubName: string;
  /** Email domain used to match portal / logins */
  domain: string;
  location: string;
  /** GSTIN for Indian billing */
  gstNumber: string;
  /** How the tenant is billed */
  billingCycle: BillingCycle;
  status: "active" | "trial" | "suspended";
  createdAt: string;
};

/** Per-employee (seat) pricing for platform billing — INR / month. */
export const SEAT_PRICE_INR = 199;
export const PLATFORM_BASE_INR = 999;

export type BillingPlan = {
  planName: string;
  seatPriceInr: number;
  baseFeeInr: number;
  billableSeats: number;
  billingCycle: BillingCycle;
  cycleMonths: number;
  /** Amount charged each billing cycle */
  cycleTotalInr: number;
  monthlyTotalInr: number;
  annualTotalInr: number;
};

export type CompanyStats = TenantCompany & {
  employeeCount: number;
  userCount: number;
  adminName: string | null;
  billing: BillingPlan;
};

export type CompanyEmployeeRow = {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  location: string;
  status: string;
  joinDate: string;
};

export type CompanyUserRow = {
  id: string;
  name: string;
  email: string;
  roles: string[];
  employeeId: string;
};

export type CompanyWritableFields = {
  legalName?: string;
  shortName?: string;
  hubName?: string;
  domain?: string;
  location?: string;
  gstNumber?: string;
  billingCycle?: BillingCycle;
  status?: TenantCompany["status"];
};

export function cycleMonths(cycle: BillingCycle): number {
  if (cycle === "yearly") return 12;
  if (cycle === "quarterly") return 3;
  return 1;
}

export function billingCycleLabel(cycle: BillingCycle): string {
  if (cycle === "yearly") return "Yearly";
  if (cycle === "quarterly") return "Quarterly";
  return "Monthly";
}

export function pricingForEmployees(
  employeeCount: number,
  billingCycle: BillingCycle = "monthly",
): BillingPlan {
  const billableSeats = Math.max(employeeCount, 0);
  const seatPriceInr = SEAT_PRICE_INR;
  const baseFeeInr = PLATFORM_BASE_INR;
  const monthlyTotalInr = baseFeeInr + billableSeats * seatPriceInr;
  const months = cycleMonths(billingCycle);
  let planName = "Starter";
  if (billableSeats >= 100) planName = "Enterprise";
  else if (billableSeats >= 25) planName = "Growth";
  else if (billableSeats >= 10) planName = "Team";
  return {
    planName,
    seatPriceInr,
    baseFeeInr,
    billableSeats,
    billingCycle,
    cycleMonths: months,
    cycleTotalInr: monthlyTotalInr * months,
    monthlyTotalInr,
    annualTotalInr: monthlyTotalInr * 12,
  };
}

let companies: TenantCompany[] = [
  {
    id: DEFAULT_COMPANY_ID,
    slug: "orange-data-tech",
    shortName: "Orange Star",
    legalName: "Orange Data Tech Pvt. Ltd.",
    hubName: "Orange Hub",
    domain: "orangedatatech.com",
    location: "Indore",
    gstNumber: "23AABCO1234A1Z5",
    billingCycle: "yearly",
    status: "active",
    createdAt: "2019-06-10",
  },
  {
    id: "co-northpeak",
    slug: "northpeak-systems",
    shortName: "Northpeak",
    legalName: "Northpeak Systems Pvt. Ltd.",
    hubName: "Northpeak People",
    domain: "northpeak.demo",
    location: "Pune",
    gstNumber: "27AABCN5678B1Z2",
    billingCycle: "monthly",
    status: "active",
    createdAt: "2024-02-01",
  },
  {
    id: "co-brightwave",
    slug: "brightwave-labs",
    shortName: "Brightwave",
    legalName: "Brightwave Labs LLP",
    hubName: "Brightwave HR",
    domain: "brightwave.demo",
    location: "Bengaluru",
    gstNumber: "29AABCB9012C1Z8",
    billingCycle: "quarterly",
    status: "trial",
    createdAt: "2025-11-01",
  },
];

export function snapshotCompanies() {
  return companies.map((row) => ({ ...row }));
}

export function restoreCompanies(rows: TenantCompany[]) {
  if (!rows.length) return;
  companies = rows.map((row) => ({ ...row }));
}

export function listCompanies(): TenantCompany[] {
  return [...companies].sort((a, b) => a.legalName.localeCompare(b.legalName));
}

export function findCompany(idOrSlug: string | null | undefined): TenantCompany | null {
  if (!idOrSlug) return null;
  const needle = idOrSlug.trim().toLowerCase();
  return (
    companies.find(
      (company) =>
        company.id === idOrSlug ||
        company.slug === needle ||
        company.domain.toLowerCase() === needle,
    ) ?? null
  );
}

export function companyForUser(user: Pick<AuthUser, "companyId" | "email">): TenantCompany {
  const byId = findCompany(user.companyId);
  if (byId) return byId;
  const domain = user.email.split("@")[1]?.toLowerCase();
  const byDomain = domain ? findCompany(domain) : null;
  return byDomain ?? findCompany(DEFAULT_COMPANY_ID)!;
}

export function companyStats(
  people: Array<Pick<Employee, "companyId">>,
  users: Array<Pick<AuthUser, "companyId" | "name" | "roles">>,
): CompanyStats[] {
  return listCompanies().map((company) => {
    const employeeCount = people.filter(
      (person) => (person.companyId ?? DEFAULT_COMPANY_ID) === company.id,
    ).length;
    const companyUsers = users.filter(
      (account) => (account.companyId ?? DEFAULT_COMPANY_ID) === company.id,
    );
    const admin =
      companyUsers.find((account) =>
        account.roles.some((role) =>
          ["super_admin", "company_admin", "hr_head"].includes(role),
        ),
      ) ??
      companyUsers[0] ??
      null;
    return {
      ...company,
      employeeCount,
      userCount: companyUsers.length,
      adminName: admin?.name ?? null,
      billing: pricingForEmployees(employeeCount, company.billingCycle),
    };
  });
}

export function platformTotals(stats: CompanyStats[]) {
  return {
    companies: stats.length,
    employees: stats.reduce((sum, row) => sum + row.employeeCount, 0),
    users: stats.reduce((sum, row) => sum + row.userCount, 0),
    activeCompanies: stats.filter((row) => row.status === "active").length,
    monthlyRevenueInr: stats.reduce((sum, row) => sum + row.billing.monthlyTotalInr, 0),
    annualRevenueInr: stats.reduce((sum, row) => sum + row.billing.annualTotalInr, 0),
  };
}

export function companyPeople(
  companyId: string,
  people: Employee[],
  users: AuthUser[],
): {
  employees: CompanyEmployeeRow[];
  users: CompanyUserRow[];
} {
  const employees = people
    .filter((person) => (person.companyId ?? DEFAULT_COMPANY_ID) === companyId)
    .map((person) => ({
      id: person.id,
      employeeCode: person.employeeCode,
      name: `${person.firstName} ${person.lastName}`.trim(),
      email: person.email,
      department: person.department,
      designation: person.designation,
      location: person.location,
      status: person.status,
      joinDate: person.joinDate,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const logins = users
    .filter((account) => (account.companyId ?? DEFAULT_COMPANY_ID) === companyId)
    .map((account) => ({
      id: account.id,
      name: account.name,
      email: account.email,
      roles: account.roles,
      employeeId: account.employeeId,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { employees, users: logins };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

function normalizeGst(value: string | undefined): string {
  return (value ?? "").trim().toUpperCase();
}

function normalizeDomain(value: string | undefined, fallback: string): string {
  return (value?.trim().toLowerCase().replace(/^@/, "") || fallback).slice(0, 80);
}

function assertValidBillingCycle(value: string | undefined): BillingCycle {
  if (value === "monthly" || value === "quarterly" || value === "yearly") return value;
  if (!value) return "monthly";
  throw new Error("Billing cycle must be monthly, quarterly, or yearly.");
}

export function createCompany(
  input: CompanyWritableFields & { legalName: string },
): TenantCompany {
  const legalName = input.legalName.trim();
  if (!legalName) throw new Error("Company name is required.");

  const shortName = (input.shortName?.trim() || legalName.split(" ")[0] || "Company").slice(
    0,
    24,
  );
  const hubName = (input.hubName?.trim() || `${shortName}HRM`).slice(0, 40);
  const slugBase = slugify(legalName) || `company-${Date.now().toString(36)}`;
  let slug = slugBase;
  let n = 2;
  while (companies.some((company) => company.slug === slug)) {
    slug = `${slugBase}-${n}`;
    n += 1;
  }

  const domainRaw = normalizeDomain(input.domain, `${slug}.demo`);
  if (companies.some((company) => company.domain === domainRaw)) {
    throw new Error("That email domain is already used by another company.");
  }

  const company: TenantCompany = {
    id: `co-${Date.now().toString(36)}`,
    slug,
    shortName,
    legalName,
    hubName,
    domain: domainRaw,
    location: input.location?.trim() || "India",
    gstNumber: normalizeGst(input.gstNumber),
    billingCycle: assertValidBillingCycle(input.billingCycle),
    status: input.status ?? "trial",
    createdAt: new Date().toISOString().slice(0, 10),
  };
  companies = [...companies, company];
  return company;
}

export function updateCompany(id: string, input: CompanyWritableFields): TenantCompany {
  const index = companies.findIndex(
    (company) => company.id === id || company.slug === id.toLowerCase(),
  );
  if (index < 0) throw new Error("Company not found.");

  const current = companies[index];
  const legalName = input.legalName?.trim() ?? current.legalName;
  if (!legalName) throw new Error("Company name is required.");

  const shortName = (
    input.shortName?.trim() ??
    current.shortName ??
    legalName.split(" ")[0] ??
    "Company"
  ).slice(0, 24);
  const hubName = (input.hubName?.trim() ?? current.hubName).slice(0, 40);
  const domainRaw = normalizeDomain(input.domain, current.domain);

  if (
    companies.some(
      (company, idx) => idx !== index && company.domain.toLowerCase() === domainRaw,
    )
  ) {
    throw new Error("That email domain is already used by another company.");
  }

  const next: TenantCompany = {
    ...current,
    legalName,
    shortName,
    hubName,
    domain: domainRaw,
    location: input.location?.trim() || current.location,
    gstNumber:
      input.gstNumber !== undefined ? normalizeGst(input.gstNumber) : current.gstNumber,
    billingCycle:
      input.billingCycle !== undefined
        ? assertValidBillingCycle(input.billingCycle)
        : current.billingCycle,
    status: input.status ?? current.status,
  };

  companies = companies.map((company, idx) => (idx === index ? next : company));
  return next;
}

export function portalBrand(company: TenantCompany | null) {
  if (!company) {
    return {
      short: "Orange Star",
      product: "Orange Star HRMS",
      hub: "Orange Hub",
      company: "Orange Data Tech Pvt. Ltd.",
      org: "Orange Data Tech",
    };
  }
  return {
    short: company.shortName,
    product: `${company.shortName} HRMS`,
    hub: company.hubName,
    company: company.legalName,
    org: company.legalName.replace(/\s+(Pvt\.?\s*Ltd\.?|LLP|Inc\.?)$/i, "").trim(),
  };
}
