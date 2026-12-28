import {
  companyStats,
  listCompanies,
  PLATFORM_BASE_INR,
  SEAT_PRICE_INR,
  type BillingCycle,
} from "@/lib/companies";
import { demoAccounts, employees } from "@/lib/data";

export type PlatformServiceId =
  | "email"
  | "in_app_notifications"
  | "sms"
  | "whatsapp"
  | "push"
  | "calendar_sync"
  | "sso"
  | "webhooks";

export type PlatformServiceDef = {
  id: PlatformServiceId;
  label: string;
  description: string;
  category: "Messaging" | "Access" | "Integrations";
  defaultEnabled: boolean;
};

export const PLATFORM_SERVICES: PlatformServiceDef[] = [
  {
    id: "email",
    label: "Transactional email",
    description: "Payslips, leave updates, onboarding, and password reset mail.",
    category: "Messaging",
    defaultEnabled: true,
  },
  {
    id: "in_app_notifications",
    label: "In-app notifications",
    description: "Bell alerts for approvals, announcements, and task reminders.",
    category: "Messaging",
    defaultEnabled: true,
  },
  {
    id: "sms",
    label: "SMS alerts",
    description: "OTP, punch reminders, and critical payroll notices.",
    category: "Messaging",
    defaultEnabled: false,
  },
  {
    id: "whatsapp",
    label: "WhatsApp business",
    description: "Optional WhatsApp delivery for leave and attendance nudges.",
    category: "Messaging",
    defaultEnabled: false,
  },
  {
    id: "push",
    label: "Mobile push",
    description: "Push notifications for the future OrangeHRM mobile app.",
    category: "Messaging",
    defaultEnabled: false,
  },
  {
    id: "calendar_sync",
    label: "Calendar sync",
    description: "Sync holidays and leave to Google / Outlook calendars.",
    category: "Integrations",
    defaultEnabled: false,
  },
  {
    id: "sso",
    label: "SSO / SAML",
    description: "Company IdP login for enterprise tenants.",
    category: "Access",
    defaultEnabled: false,
  },
  {
    id: "webhooks",
    label: "Outbound webhooks",
    description: "Send hire / exit / payroll events to external systems.",
    category: "Integrations",
    defaultEnabled: false,
  },
];

export type CompanyServiceState = {
  companyId: string;
  services: Record<PlatformServiceId, boolean>;
};

export type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
};

export type PlatformSettings = {
  seatPriceInr: number;
  baseFeeInr: number;
  defaultBillingCycle: BillingCycle;
  maintenanceMode: boolean;
  allowNewTrials: boolean;
  supportEmail: string;
};

function defaultServices(): Record<PlatformServiceId, boolean> {
  return Object.fromEntries(
    PLATFORM_SERVICES.map((service) => [service.id, service.defaultEnabled]),
  ) as Record<PlatformServiceId, boolean>;
}

let serviceState: CompanyServiceState[] = listCompanies().map((company) => ({
  companyId: company.id,
  services: {
    ...defaultServices(),
    // Seed variety for demo
    ...(company.id === "co-brightwave"
      ? { sms: false, whatsapp: false, sso: false }
      : company.id === "co-northpeak"
        ? { sms: true, calendar_sync: true }
        : { sms: true, sso: true, webhooks: true }),
  },
}));

let settings: PlatformSettings = {
  seatPriceInr: SEAT_PRICE_INR,
  baseFeeInr: PLATFORM_BASE_INR,
  defaultBillingCycle: "monthly",
  maintenanceMode: false,
  allowNewTrials: true,
  supportEmail: "support@orangedatatech.com",
};

let auditLog: AuditEvent[] = [
  {
    id: "aud-1",
    at: "2026-03-18T09:12:00+05:30",
    actor: "Harsh Dubey",
    action: "company.update",
    target: "Orange Data Tech Pvt. Ltd.",
    detail: "Updated GST and yearly billing cycle.",
  },
  {
    id: "aud-2",
    at: "2026-03-17T16:40:00+05:30",
    actor: "Harsh Dubey",
    action: "service.toggle",
    target: "Northpeak Systems",
    detail: "Enabled SMS alerts for the tenant.",
  },
  {
    id: "aud-3",
    at: "2026-03-16T11:05:00+05:30",
    actor: "System",
    action: "billing.cycle",
    target: "Brightwave Labs LLP",
    detail: "Trial tenant billed quarterly seat package.",
  },
  {
    id: "aud-4",
    at: "2026-03-15T14:22:00+05:30",
    actor: "Harsh Dubey",
    action: "user.roles",
    target: "Meera Iyer",
    detail: "Confirmed Company Admin on Brightwave.",
  },
];

function pushAudit(event: Omit<AuditEvent, "id" | "at">) {
  auditLog = [
    {
      id: `aud-${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      ...event,
    },
    ...auditLog,
  ].slice(0, 100);
}

export function snapshotPlatform() {
  return {
    serviceState: structuredClone(serviceState),
    settings: { ...settings },
    auditLog: auditLog.map((row) => ({ ...row })),
  };
}

export function restorePlatform(snapshot: {
  serviceState?: typeof serviceState;
  settings?: PlatformSettings;
  auditLog?: AuditEvent[];
}) {
  if (snapshot.serviceState) serviceState = structuredClone(snapshot.serviceState);
  if (snapshot.settings) settings = { ...snapshot.settings };
  if (snapshot.auditLog) auditLog = snapshot.auditLog.map((row) => ({ ...row }));
}

export function listPlatformServices() {
  return PLATFORM_SERVICES;
}

export function companyServiceEnabled(companyId: string, serviceId: PlatformServiceId) {
  const row = listCompanyServiceMatrix().find((item) => item.companyId === companyId);
  return Boolean(row?.services[serviceId]);
}

export function listCompanyServiceMatrix() {
  const companies = listCompanies();
  return companies.map((company) => {
    const row =
      serviceState.find((item) => item.companyId === company.id) ?? {
        companyId: company.id,
        services: defaultServices(),
      };
    return {
      companyId: company.id,
      legalName: company.legalName,
      shortName: company.shortName,
      status: company.status,
      services: row.services,
    };
  });
}

export function setCompanyService(
  companyId: string,
  serviceId: PlatformServiceId,
  enabled: boolean,
  actorName: string,
) {
  const company = listCompanies().find((item) => item.id === companyId);
  if (!company) throw new Error("Company not found.");
  if (!PLATFORM_SERVICES.some((service) => service.id === serviceId)) {
    throw new Error("Unknown platform service.");
  }

  const existing = serviceState.find((item) => item.companyId === companyId);
  if (existing) {
    serviceState = serviceState.map((item) =>
      item.companyId === companyId
        ? { ...item, services: { ...item.services, [serviceId]: enabled } }
        : item,
    );
  } else {
    serviceState = [
      ...serviceState,
      { companyId, services: { ...defaultServices(), [serviceId]: enabled } },
    ];
  }

  const label = PLATFORM_SERVICES.find((service) => service.id === serviceId)?.label ?? serviceId;
  pushAudit({
    actor: actorName,
    action: "service.toggle",
    target: company.legalName,
    detail: `${enabled ? "Enabled" : "Disabled"} ${label}.`,
  });

  return listCompanyServiceMatrix().find((row) => row.companyId === companyId)!;
}

export function getPlatformSettings() {
  return { ...settings };
}

export function updatePlatformSettings(
  patch: Partial<PlatformSettings>,
  actorName: string,
): PlatformSettings {
  settings = { ...settings, ...patch };
  pushAudit({
    actor: actorName,
    action: "settings.update",
    target: "Platform",
    detail: "Updated platform billing / maintenance settings.",
  });
  return getPlatformSettings();
}

export function listAuditEvents() {
  return [...auditLog];
}

export function platformOverview() {
  const stats = companyStats(employees, demoAccounts);
  const matrix = listCompanyServiceMatrix();
  const serviceTotals = PLATFORM_SERVICES.map((service) => ({
    id: service.id,
    label: service.label,
    enabledCompanies: matrix.filter((row) => row.services[service.id]).length,
    totalCompanies: matrix.length,
  }));

  return {
    settings: getPlatformSettings(),
    totals: {
      companies: stats.length,
      activeCompanies: stats.filter((row) => row.status === "active").length,
      trialCompanies: stats.filter((row) => row.status === "trial").length,
      employees: stats.reduce((sum, row) => sum + row.employeeCount, 0),
      users: stats.reduce((sum, row) => sum + row.userCount, 0),
      monthlyRevenueInr: stats.reduce((sum, row) => sum + row.billing.monthlyTotalInr, 0),
      annualRevenueInr: stats.reduce((sum, row) => sum + row.billing.annualTotalInr, 0),
    },
    companies: stats,
    serviceTotals,
    recentAudit: listAuditEvents().slice(0, 6),
  };
}
