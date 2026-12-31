import { isAdminRole, isSuperAdminRole, primaryRole } from "@/lib/roles";
import type {
  AttendanceDay,
  AttendanceRequest,
  AttendanceSummary,
  AuthUser,
  CompanyProfile,
  Compensation,
  Employee,
  EmployeeRecord,
  Holiday,
  LeaveBalance,
  LeaveRequest,
  LeaveType,
  UserRole,
} from "@/lib/types";

import { DEFAULT_COMPANY_ID, findCompany } from "@/lib/companies";
import { ODT_LOGIN, ODT_PEOPLE, type OdtPerson } from "@/lib/odt-people";
import { EXTRA_PEOPLE, accountIdFor, tdsFor, type ExtraPerson } from "@/lib/tenant-people";
import { RETIRED_ROLE_MAP, canonicalizeRoles, type RoleId } from "@/lib/permissions/catalog";
import {
  formatPhone,
  isValidMobile,
  phonesMatch,
  seedPhoneFromSerial,
} from "@/lib/phone";

import { asOfDate, asOfMonth, daysInMonth, monthDiff, monthLabel, shiftIsoByMonths } from "@/lib/clock";
import { countLeaveWorkingDays } from "@/lib/leave-days";
import { canDecideLeave } from "@/lib/leave-access";

export { asOfDate, asOfMonth };

export const COMPANY: CompanyProfile = {
  legalName: "Orange Data Tech Pvt. Ltd.",
  address: "4th Floor, Brilliant Sapphire, Vijay Nagar, Indore 452010",
  cin: "U72900MP2019PTC048210",
  tan: "BPLOxxx21F",
};

function account(
  id: string,
  person: {
    email: string;
    name: string;
    employeeId: string;
    roles: readonly string[];
    companyId?: string;
    phone?: string;
  },
): AuthUser {
  const roles = [...person.roles] as UserRole[];
  return {
    id,
    email: person.email,
    name: person.name,
    phone: person.phone ?? "",
    employeeId: person.employeeId,
    companyId: person.companyId ?? DEFAULT_COMPANY_ID,
    roles,
    role: primaryRole(roles as RoleId[]) as UserRole,
  };
}

export let demoAccounts: AuthUser[] = [
  account("user-super", ODT_LOGIN.superAdmin),
  account("user-company", ODT_LOGIN.companyAdmin),
  account("user-hr", ODT_LOGIN.hrHead),
  account("user-hr-mgr", ODT_LOGIN.hrManager),
  account("user-hr-exec", ODT_LOGIN.hrExecutive),
  account("user-recruiter", ODT_LOGIN.recruiter),
  account("user-payroll", ODT_LOGIN.payrollAdmin),
  account("user-payroll-appr", ODT_LOGIN.payrollApprover),
  account("user-finance", ODT_LOGIN.financeManager),
  account("user-dept", ODT_LOGIN.departmentHead),
  account("user-mgr", ODT_LOGIN.manager),
  account("user-lead", ODT_LOGIN.teamLead),
  account("user-emp", ODT_LOGIN.employee),
  account("user-it", ODT_LOGIN.itAdmin),
  account("user-compliance", ODT_LOGIN.complianceOfficer),
  account("user-auditor", ODT_LOGIN.auditor),
  account("user-swapmil", ODT_LOGIN.swapmilKushwah),
  account("user-shashank", ODT_LOGIN.shashankChoker),
  account("user-np-hr", {
    email: "kavya.deshmukh@northpeak.demo",
    name: "Kavya Deshmukh",
    employeeId: "emp-np-001",
    roles: ["hr_head"],
    companyId: "co-northpeak",
  }),
  account("user-np-emp", {
    email: "arjun.patil@northpeak.demo",
    name: "Arjun Patil",
    employeeId: "emp-np-002",
    roles: ["employee"],
    companyId: "co-northpeak",
  }),
  account("user-bw-admin", {
    email: "meera.iyer@brightwave.demo",
    name: "Meera Iyer",
    employeeId: "emp-bw-001",
    roles: ["company_admin"],
    companyId: "co-brightwave",
  }),
  account("user-bw-emp", {
    email: "rohan.shetty@brightwave.demo",
    name: "Rohan Shetty",
    employeeId: "emp-bw-002",
    roles: ["employee"],
    companyId: "co-brightwave",
  }),
  // Admin teams and staff for every company (see tenant-people.ts).
  ...EXTRA_PEOPLE.map((person) =>
    account(accountIdFor(person), {
      email: person.email,
      name: `${person.first} ${person.last}`,
      employeeId: person.id,
      roles: person.roles,
      companyId: person.companyId,
      phone: person.phone,
    }),
  ),
];

type Seed = {
  id: string;
  code: string;
  companyId?: string;
  first: string;
  last: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  location: string;
  joinDate: string;
  status: Employee["status"];
  managerId: string | null;
  initials: string;
  grade: string;
  workMode?: Employee["workMode"];
  shift?: string;
  costCenter: string;
  dob: string;
  gender: string;
  blood: string;
  marital: string;
  address: string;
  emergency: Employee["emergencyContact"];
  pan: string;
  uan: string;
  aadhaar: string;
  pf: string;
  bank: Employee["bank"];
  basic: number;
  hra: number;
  special: number;
  tds: number;
  notice?: number;
  probationEnd?: string | null;
};

function pay(
  basic: number,
  hra: number,
  special: number,
  tds: number,
): Compensation {
  const monthlyGross = basic + hra + special;
  const monthlyPf = Math.round(basic * 0.12);
  const monthlyPt = 200;
  const monthlyEmployerPf = monthlyPf;
  const monthlyGratuity = Math.round(basic * 0.0481);
  const monthlyNet = monthlyGross - monthlyPf - monthlyPt - tds;
  const annualCtc = (monthlyGross + monthlyEmployerPf + monthlyGratuity) * 12;
  return {
    annualCtc,
    monthlyGross,
    basic,
    hra,
    specialAllowance: special,
    monthlyTds: tds,
    monthlyPf,
    monthlyPt,
    monthlyEmployerPf,
    monthlyGratuity,
    monthlyNet,
  };
}

function hire(seed: Seed): Employee {
  const displayName = `${seed.first} ${seed.last}`.trim();
  const personalEmail = seed.email.replace("@", ".personal@");
  const marriageDate =
    seed.marital === "Married"
      ? `${Number(seed.dob.slice(0, 4)) + 26}-12-09`
      : null;

  return {
    id: seed.id,
    employeeCode: seed.code,
    companyId: seed.companyId ?? DEFAULT_COMPANY_ID,
    firstName: seed.first,
    middleName: "",
    lastName: seed.last,
    displayName,
    email: seed.email,
    personalEmail,
    phone: seed.phone,
    workPhone: "",
    residencePhone: "",
    department: seed.department,
    designation: seed.designation,
    location: seed.location,
    joinDate: seed.joinDate,
    status: seed.status,
    managerId: seed.managerId,
    avatarInitials: seed.initials,
    employmentType: "Full-time",
    workMode: seed.workMode ?? "Hybrid",
    grade: seed.grade,
    shift: seed.shift ?? "General · 09:30–18:30 IST",
    costCenter: seed.costCenter,
    dateOfBirth: seed.dob,
    officialDateOfBirth: seed.dob,
    gender: seed.gender,
    bloodGroup: seed.blood,
    maritalStatus: seed.marital,
    marriageDate,
    nationality: "India",
    physicallyHandicapped: false,
    address: seed.address,
    permanentAddress: seed.address,
    professionalSummary: "",
    experience: [],
    education: [],
    relations: [],
    emergencyContact: seed.emergency,
    localEmergencyContact: { name: "", relation: "", phone: "" },
    identityDocs: [
      {
        id: `${seed.id}-aadhaar`,
        category: "photo_id",
        type: "Aadhaar Card",
        status: "pending",
        numberMasked: seed.aadhaar,
        nameOnDoc: displayName,
      },
      {
        id: `${seed.id}-pan-id`,
        category: "photo_id",
        type: "PAN Card",
        status: "verified",
        numberMasked: seed.pan,
        nameOnDoc: displayName,
        dateOfBirth: seed.dob,
        fatherName: seed.emergency.name.includes(" ")
          ? seed.emergency.name
          : undefined,
      },
      {
        id: `${seed.id}-aadhaar-addr`,
        category: "address_proof",
        type: "Aadhaar Card",
        status: "pending",
        numberMasked: seed.aadhaar,
      },
      {
        id: `${seed.id}-pan-pay`,
        category: "payroll",
        type: "PAN Card",
        status: "verified",
        numberMasked: seed.pan,
        nameOnDoc: displayName,
        dateOfBirth: seed.dob,
      },
    ],
    pan: seed.pan,
    uan: seed.uan,
    aadhaarMasked: seed.aadhaar,
    pfNumber: seed.pf,
    bank: seed.bank,
    compensation: pay(seed.basic, seed.hra, seed.special, seed.tds),
    noticePeriodDays: seed.notice ?? 60,
    probationEnd: seed.probationEnd ?? null,
    documents: [
      {
        id: `${seed.id}-offer`,
        name: "Offer letter",
        category: "Employment",
        updatedAt: seed.joinDate,
      },
      {
        id: `${seed.id}-appointment`,
        name: "Appointment letter",
        category: "Employment",
        updatedAt: seed.joinDate,
      },
      {
        id: `${seed.id}-pan`,
        name: "PAN card",
        category: "Identity",
        updatedAt: seed.joinDate,
      },
      {
        id: `${seed.id}-cheque`,
        name: "Cancelled cheque",
        category: "Payroll",
        updatedAt: seed.joinDate,
      },
      {
        id: `${seed.id}-form16`,
        name: "Form 16 · FY 2024-25",
        category: "Tax",
        updatedAt: "2025-06-15",
      },
    ],
  };
}

function seedFromOdt(person: OdtPerson, index: number): Seed {
  const serial = Number(person.code.replace(/\D/g, "")) || 1000 + index;
  const firstInitial = person.first[0] ?? "X";
  const lastInitial = person.last.split(" ").pop()?.[0] ?? "X";
  const payBand =
    person.grade === "L6"
      ? { basic: 95000, hra: 47500, special: 42500, tds: 14000 }
      : person.grade === "L5"
        ? { basic: 72000, hra: 36000, special: 34000, tds: 9000 }
        : person.grade === "L4"
          ? { basic: 52000, hra: 26000, special: 24000, tds: 4800 }
          : person.grade === "L1"
            ? { basic: 18000, hra: 9000, special: 8000, tds: 400 }
            : { basic: 38000, hra: 19000, special: 18000, tds: 2800 };

  return {
    id: person.id,
    code: person.code,
    first: person.first,
    last: person.last,
    email: person.email,
    phone: seedPhoneFromSerial(serial),
    department: person.department,
    designation: person.designation,
    location: person.location,
    joinDate: person.joinDate,
    status: person.status,
    managerId: person.managerId,
    initials: `${firstInitial}${lastInitial}`.toUpperCase(),
    grade: person.grade,
    workMode: person.workMode,
    costCenter:
      person.department === "Software Engineering"
        ? "CC-SWE"
        : person.department === "IT & Infrastructure"
          ? "CC-IT"
          : "CC-DE",
    dob: `${1988 + (serial % 12)}-${String((serial % 12) + 1).padStart(2, "0")}-${String((serial % 27) + 1).padStart(2, "0")}`,
    gender: person.gender,
    blood: ["O+", "B+", "A+", "AB+", "O-"][serial % 5],
    marital: serial % 3 === 0 ? "Married" : "Single",
    address: `Flat ${100 + (serial % 80)}, Scheme No. ${54 + (serial % 20)}, Vijay Nagar, Indore 452010`,
    emergency: {
      name: "Emergency contact",
      relation: "Family",
      phone: "+91 98000 11223",
    },
    pan: `XXXXX${String(serial).slice(-4)}X`,
    uan: `100${String(880000000 + serial).slice(-9)}`,
    aadhaar: `XXXX XXXX ${String(1000 + (serial % 9000)).slice(-4)}`,
    pf: `MP/IND/0048211/${String(serial).padStart(7, "0")}`,
    bank: {
      name: "HDFC Bank",
      accountMasked: `XXXX XX${String(serial).slice(-4)}`,
      ifsc: "HDFC0002401",
    },
    basic: payBand.basic,
    hra: payBand.hra,
    special: payBand.special,
    tds: payBand.tds,
    notice: person.grade === "L6" || person.grade === "L5" ? 90 : 60,
    probationEnd: person.status === "probation" ? "2026-12-31" : null,
    companyId: DEFAULT_COMPANY_ID,
  };
}

const tenantSeeds: Seed[] = [
  {
    id: "emp-np-001",
    code: "NP-1001",
    companyId: "co-northpeak",
    first: "Kavya",
    last: "Deshmukh",
    email: "kavya.deshmukh@northpeak.demo",
    phone: "+91 98700 11001",
    department: "People Ops",
    designation: "HR Head",
    location: "Pune",
    joinDate: "2024-02-12",
    status: "active",
    managerId: "emp-np-003",
    initials: "KD",
    grade: "L5",
    workMode: "Office",
    costCenter: "NP-HR",
    dob: "1990-04-12",
    gender: "Female",
    blood: "B+",
    marital: "Married",
    address: "Baner, Pune",
    emergency: { name: "Family", relation: "Spouse", phone: "+91 98700 11000" },
    pan: "XXXXX1001X",
    uan: "100880001001",
    aadhaar: "XXXX XXXX 1001",
    pf: "MH/PUN/1001/0001001",
    bank: { name: "ICICI Bank", accountMasked: "XXXX XX1001", ifsc: "ICIC0001001" },
    basic: 60000,
    hra: 30000,
    special: 25000,
    tds: 7000,
  },
  {
    id: "emp-np-002",
    code: "NP-1002",
    companyId: "co-northpeak",
    first: "Arjun",
    last: "Patil",
    email: "arjun.patil@northpeak.demo",
    phone: "+91 98700 11002",
    department: "Engineering",
    designation: "Software Engineer",
    location: "Pune",
    joinDate: "2024-06-01",
    status: "active",
    managerId: "emp-np-010",
    initials: "AP",
    grade: "L3",
    workMode: "Hybrid",
    costCenter: "NP-ENG",
    dob: "1996-08-20",
    gender: "Male",
    blood: "O+",
    marital: "Single",
    address: "Hinjewadi, Pune",
    emergency: { name: "Family", relation: "Parent", phone: "+91 98700 11003" },
    pan: "XXXXX1002X",
    uan: "100880001002",
    aadhaar: "XXXX XXXX 1002",
    pf: "MH/PUN/1001/0001002",
    bank: { name: "HDFC Bank", accountMasked: "XXXX XX1002", ifsc: "HDFC0001002" },
    basic: 35000,
    hra: 17500,
    special: 15000,
    tds: 2500,
  },
  {
    id: "emp-bw-001",
    code: "BW-2001",
    companyId: "co-brightwave",
    first: "Meera",
    last: "Iyer",
    email: "meera.iyer@brightwave.demo",
    phone: "+91 98800 22001",
    department: "Operations",
    designation: "Company Admin",
    location: "Bengaluru",
    joinDate: "2025-11-03",
    status: "active",
    managerId: null,
    initials: "MI",
    grade: "L5",
    workMode: "Office",
    costCenter: "BW-OPS",
    dob: "1989-11-02",
    gender: "Female",
    blood: "A+",
    marital: "Married",
    address: "Indiranagar, Bengaluru",
    emergency: { name: "Family", relation: "Spouse", phone: "+91 98800 22000" },
    pan: "XXXXX2001X",
    uan: "100880002001",
    aadhaar: "XXXX XXXX 2001",
    pf: "KA/BNG/2001/0002001",
    bank: { name: "Axis Bank", accountMasked: "XXXX XX2001", ifsc: "UTIB0002001" },
    basic: 55000,
    hra: 27500,
    special: 22000,
    tds: 6000,
  },
  {
    id: "emp-bw-002",
    code: "BW-2002",
    companyId: "co-brightwave",
    first: "Rohan",
    last: "Shetty",
    email: "rohan.shetty@brightwave.demo",
    phone: "+91 98800 22002",
    department: "Product",
    designation: "Employee",
    location: "Bengaluru",
    joinDate: "2025-12-01",
    status: "probation",
    managerId: "emp-bw-010",
    initials: "RS",
    grade: "L2",
    workMode: "Office",
    costCenter: "BW-PROD",
    dob: "1998-03-14",
    gender: "Male",
    blood: "B+",
    marital: "Single",
    address: "Koramangala, Bengaluru",
    emergency: { name: "Family", relation: "Parent", phone: "+91 98800 22003" },
    pan: "XXXXX2002X",
    uan: "100880002002",
    aadhaar: "XXXX XXXX 2002",
    pf: "KA/BNG/2001/0002002",
    bank: { name: "SBI", accountMasked: "XXXX XX2002", ifsc: "SBIN0002002" },
    basic: 28000,
    hra: 14000,
    special: 12000,
    tds: 1200,
  },
];

const BANKS = [
  { name: "HDFC Bank", ifscPrefix: "HDFC0" },
  { name: "ICICI Bank", ifscPrefix: "ICIC0" },
  { name: "Axis Bank", ifscPrefix: "UTIB0" },
  { name: "State Bank of India", ifscPrefix: "SBIN0" },
  { name: "Kotak Mahindra Bank", ifscPrefix: "KKBK0" },
];

function seedFromExtra(person: ExtraPerson): Seed {
  const serial = String(person.index).padStart(4, "0");
  const bank = BANKS[person.index % BANKS.length];
  const year = 1986 + (person.index % 14);
  const month = String(1 + (person.index % 12)).padStart(2, "0");
  const day = String(2 + (person.index % 25)).padStart(2, "0");
  return {
    id: person.id,
    code: person.code,
    companyId: person.companyId,
    first: person.first,
    last: person.last,
    email: person.email,
    phone: person.phone,
    department: person.department,
    designation: person.designation,
    location: person.location,
    joinDate: person.joinDate,
    status: person.status,
    managerId: person.managerId,
    initials: `${person.first[0] ?? ""}${person.last[0] ?? ""}`.toUpperCase(),
    grade: person.grade,
    workMode: person.workMode,
    costCenter: person.costCenter,
    dob: `${year}-${month}-${day}`,
    gender: person.index % 2 === 0 ? "Female" : "Male",
    blood: ["A+", "B+", "O+", "AB+"][person.index % 4],
    marital: person.index % 3 === 0 ? "Married" : "Single",
    address: person.location,
    emergency: { name: "Family", relation: "Parent", phone: person.phone },
    pan: `XXXXX${serial}X`,
    uan: `1008800${serial}`,
    aadhaar: `XXXX XXXX ${serial}`,
    pf: `PF/${person.code}/${serial}`,
    bank: {
      name: bank.name,
      accountMasked: `XXXX XX${serial}`,
      ifsc: `${bank.ifscPrefix}${String(person.index).padStart(6, "0")}`,
    },
    basic: person.basic,
    hra: Math.round(person.basic / 2),
    special: Math.round((person.basic * 0.4) / 100) * 100,
    tds: tdsFor(person.basic),
    notice: person.grade >= "L5" ? 90 : 60,
    probationEnd: person.status === "probation" ? "2026-12-31" : null,
  };
}

const roster: Seed[] = [
  ...ODT_PEOPLE.map(seedFromOdt),
  ...tenantSeeds,
  ...EXTRA_PEOPLE.map(seedFromExtra),
];

export const employees: Employee[] = roster.map(hire);

/** Pristine seed rows, used to add seed people missing from an older saved database. */
const SEED_EMPLOYEES: Employee[] = structuredClone(employees);
const SEED_ACCOUNTS: AuthUser[] = demoAccounts.map((row) => ({ ...row, roles: [...row.roles] }));

export function addEmployee(input: {
  firstName: string;
  lastName: string;
  designation: string;
  department: string;
  managerId: string | null;
  location?: string;
  companyId?: string;
}) {
  const first = input.firstName.trim();
  const last = input.lastName.trim();
  const serial = 1700 + employees.length;
  const id = `emp-n${serial}`;
  const manager = input.managerId ? findEmployee(input.managerId) : null;
  const companyId = manager?.companyId ?? input.companyId ?? DEFAULT_COMPANY_ID;
  const tenant = findCompany(companyId);
  const domain = tenant?.domain ?? "orangedatatech.com";
  const prefix =
    companyId === DEFAULT_COMPANY_ID
      ? "ODT"
      : (tenant?.shortName ?? "EMP").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "EMP";
  const slug = `${first}.${last}`.toLowerCase().replace(/[^a-z.]+/g, "");
  let email = `${slug || "teammate"}@${domain}`;
  if (employees.some((person) => person.email === email)) {
    email = `${slug || "teammate"}.${serial}@${domain}`;
  }
  const employee = hire({
    id,
    code: `${prefix}-${serial}`,
    companyId,
    first,
    last,
    email,
    phone: "+91 98000 01000",
    department: input.department.trim(),
    designation: input.designation.trim(),
    location: input.location?.trim() || manager?.location || "Indore",
    joinDate: asOfDate(),
    status: "probation",
    managerId: input.managerId,
    initials: `${first[0] ?? "N"}${last[0] ?? ""}`.toUpperCase(),
    grade: "L3",
    costCenter: "CC-NEW",
    dob: "1998-01-15",
    gender: "—",
    blood: "—",
    marital: "—",
    address: "Added from the org chart",
    emergency: { name: "—", relation: "—", phone: "—" },
    pan: "Pending",
    uan: "Pending",
    aadhaar: "Pending",
    pf: "Pending",
    bank: { name: "Pending", accountMasked: "••••", ifsc: "—" },
    basic: 30000,
    hra: 15000,
    special: 15000,
    tds: 1000,
    notice: 30,
    probationEnd: "2026-09-18",
  });
  employees.push(employee);
  return employee;
}

/** Salary written when an accepted offer becomes an employee. */
export function applyMonthlyPay(employee: Employee, monthlyGross: number, monthlyTds: number) {
  const gross = Math.max(0, Math.round(monthlyGross));
  const basic = Math.round(gross * 0.5);
  const hra = Math.round(gross * 0.3);
  const special = Math.max(0, gross - basic - hra);
  employee.compensation = pay(basic, hra, special, Math.max(0, Math.round(monthlyTds)));
}

/**
 * Create the employee record behind a new login so the person appears in the
 * company's employee list. Personal and payroll details start as "Pending" and
 * the salary is a placeholder that must be set and verified under Payroll -> Salary setup.
 */
export function createEmployeeRecord(input: {
  companyId: string;
  name: string;
  email: string;
  phone: string;
  department?: string;
  designation?: string;
  managerId?: string | null;
  location?: string;
  codePrefix?: string;
}) {
  const parts = input.name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "New";
  const last = parts.slice(1).join(" ");
  const prefix = (input.codePrefix ?? "EMP").toUpperCase();

  let serial = 1000;
  for (const person of employees) {
    const match = /^([A-Z]+)-(\d+)$/.exec(person.employeeCode);
    if (match && match[1] === prefix) serial = Math.max(serial, Number(match[2]));
  }
  serial += 1;
  let n = employees.length + 1;
  let id = `emp-n${n}`;
  while (employees.some((person) => person.id === id)) {
    n += 1;
    id = `emp-n${n}`;
  }

  const company = employees.find((person) => person.companyId === input.companyId);
  const employee = hire({
    id,
    code: `${prefix}-${serial}`,
    companyId: input.companyId,
    first,
    last,
    email: input.email.trim().toLowerCase(),
    phone: input.phone,
    department: input.department?.trim() || "Unassigned",
    designation: input.designation?.trim() || "Employee",
    location: input.location?.trim() || company?.location || "Indore",
    joinDate: asOfDate(),
    status: "probation",
    managerId: input.managerId ?? null,
    initials: `${first[0] ?? "N"}${last[0] ?? ""}`.toUpperCase(),
    grade: "L3",
    costCenter: "CC-NEW",
    dob: "1998-01-15",
    gender: "—",
    blood: "—",
    marital: "—",
    address: "Pending",
    emergency: { name: "—", relation: "—", phone: "—" },
    pan: "Pending",
    uan: "Pending",
    aadhaar: "Pending",
    pf: "Pending",
    bank: { name: "Pending", accountMasked: "••••", ifsc: "—" },
    basic: 30000,
    hra: 15000,
    special: 15000,
    tds: 1000,
    notice: 30,
    probationEnd: "2026-09-18",
  });
  employees.push(employee);
  return employee;
}

export function assignManager(employeeId: string, managerId: string | null) {
  const employee = findEmployee(employeeId);
  if (!employee) return { ok: false as const, message: "That person is no longer on the chart." };
  if (managerId === employeeId) {
    return { ok: false as const, message: "A person cannot report to themselves." };
  }
  if (managerId && !findEmployee(managerId)) {
    return { ok: false as const, message: "Choose a manager who is on the chart." };
  }
  let cursor = managerId;
  const seen = new Set<string>();
  while (cursor) {
    if (cursor === employeeId) {
      return {
        ok: false as const,
        message: "That drop would place someone above their own report.",
      };
    }
    if (seen.has(cursor)) break;
    seen.add(cursor);
    cursor = findEmployee(cursor)?.managerId ?? null;
  }
  employee.managerId = managerId;
  return { ok: true as const, employee };
}

export function findEmployee(id: string) {
  return employees.find((employee) => employee.id === id) ?? null;
}

function replaceArray<T>(target: T[], next: T[]) {
  target.splice(0, target.length, ...next);
}

export type HrDataSnapshot = {
  demoAccounts: AuthUser[];
  employees: Employee[];
  leaveBalancesByEmployee: Record<string, LeaveBalance[]>;
  leaveRequests: LeaveRequest[];
  holidays: Holiday[];
  attendanceRequests: AttendanceRequest[];
  attendanceOverlays: [string, [string, Partial<AttendanceDay>][]][];
  clockSessions: [string, ClockSession][];
};

export function snapshotHrData(): HrDataSnapshot {
  return {
    demoAccounts: demoAccounts.map((row) => ({ ...row, roles: [...row.roles] })),
    employees: employees.map((row) => structuredClone(row)),
    leaveBalancesByEmployee: structuredClone(leaveBalancesByEmployee),
    leaveRequests: leaveRequests.map((row) => ({ ...row })),
    holidays: holidays.map((row) => ({ ...row })),
    attendanceRequests: attendanceRequests.map((row) => ({ ...row })),
    attendanceOverlays: [...attendanceOverlays.entries()].map(([employeeId, days]) => [
      employeeId,
      [...days.entries()],
    ]),
    clockSessions: [...clockSessions.entries()],
  };
}

/** Seed reporting lines that changed after some databases were already saved. */
const SEED_REPARENTS: { id: string; from: string | null; to: string }[] = [
  { id: "emp-np-001", from: null, to: "emp-np-003" },
  { id: "emp-np-002", from: "emp-np-001", to: "emp-np-010" },
  { id: "emp-bw-002", from: "emp-bw-001", to: "emp-bw-010" },
];

/**
 * A saved database predates newer seed people. Add any seed employee or login that is
 * missing (by id or email) without touching anything already saved.
 */
function topUpSeedRecords() {
  const haveEmployee = new Set(employees.map((row) => row.id));
  const haveEmail = new Set(employees.map((row) => row.email.toLowerCase()));
  for (const seed of SEED_EMPLOYEES) {
    if (haveEmployee.has(seed.id) || haveEmail.has(seed.email.toLowerCase())) continue;
    employees.push(structuredClone(seed));
  }
  const haveAccount = new Set(demoAccounts.map((row) => row.id));
  const haveLogin = new Set(demoAccounts.map((row) => row.email.toLowerCase()));
  for (const seed of SEED_ACCOUNTS) {
    if (haveAccount.has(seed.id) || haveLogin.has(seed.email.toLowerCase())) continue;
    demoAccounts.push({ ...seed, roles: [...seed.roles] });
  }
  for (const move of SEED_REPARENTS) {
    const person = employees.find((row) => row.id === move.id);
    if (person && person.managerId === move.from) person.managerId = move.to;
  }
}

/** Saved logins may still name a retired custom role. Rewrite those onto the role that owns the work. */
export function rewriteRetiredAccountRoles() {
  for (let i = 0; i < demoAccounts.length; i += 1) {
    const account = demoAccounts[i];
    const raw = account.roles?.length ? account.roles : [account.role];
    const seed = SEED_ACCOUNTS.find(
      (row) => row.id === account.id || row.email.toLowerCase() === account.email.toLowerCase(),
    );
    const source =
      seed && raw.some((role) => role in RETIRED_ROLE_MAP)
        ? [...seed.roles, ...raw.filter((role) => !(role in RETIRED_ROLE_MAP))]
        : raw;
    let roles = canonicalizeRoles(source) as UserRole[];
    const seedRoles = seed ? (canonicalizeRoles(seed.roles) as UserRole[]) : [];
    if (
      seed &&
      seedRoles.includes("reporting_manager") &&
      !seedRoles.includes("department_head") &&
      roles.length === 1 &&
      roles[0] === "department_head"
    ) {
      roles = seedRoles;
    }
    demoAccounts[i] = {
      ...account,
      roles,
      role: primaryRole(roles as RoleId[]) as UserRole,
    };
  }
}

export function restoreHrData(snapshot: HrDataSnapshot) {
  if (snapshot.demoAccounts?.length) {
    replaceArray(demoAccounts, snapshot.demoAccounts);
  }
  if (snapshot.employees?.length) {
    replaceArray(employees, snapshot.employees);
  }
  topUpSeedRecords();
  rewriteRetiredAccountRoles();
  if (snapshot.leaveBalancesByEmployee) {
    for (const key of Object.keys(leaveBalancesByEmployee)) {
      delete leaveBalancesByEmployee[key];
    }
    Object.assign(leaveBalancesByEmployee, snapshot.leaveBalancesByEmployee);
  }
  if (snapshot.leaveRequests) replaceArray(leaveRequests, snapshot.leaveRequests);
  if (snapshot.holidays) replaceArray(holidays, snapshot.holidays);
  if (snapshot.attendanceRequests) {
    replaceArray(attendanceRequests, snapshot.attendanceRequests);
  }
  if (snapshot.attendanceOverlays) {
    attendanceOverlays.clear();
    for (const [employeeId, days] of snapshot.attendanceOverlays) {
      attendanceOverlays.set(employeeId, new Map(days));
    }
  }
  if (snapshot.clockSessions) {
    clockSessions.clear();
    for (const [employeeId, session] of snapshot.clockSessions) {
      clockSessions.set(employeeId, session);
    }
  }
  topUpHolidays();
  rebaseSeedCalendar();
  syncLeaveStatuses();
}

export type EmployeeProfilePatch = {
  firstName?: string;
  middleName?: string;
  lastName?: string;
  displayName?: string;
  phone?: string;
  personalEmail?: string;
  workPhone?: string;
  residencePhone?: string;
  address?: string;
  permanentAddress?: string;
  dateOfBirth?: string;
  officialDateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  maritalStatus?: string;
  marriageDate?: string | null;
  nationality?: string;
  physicallyHandicapped?: boolean;
  workMode?: Employee["workMode"];
  professionalSummary?: string;
  experience?: Employee["experience"];
  education?: Employee["education"];
  relations?: Employee["relations"];
  emergencyContact?: {
    name?: string;
    relation?: string;
    phone?: string;
  };
  localEmergencyContact?: {
    name?: string;
    relation?: string;
    phone?: string;
  };
};

const WORK_MODES: Employee["workMode"][] = ["Office", "Hybrid", "Remote"];

function requireDate(label: string, value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label} must be YYYY-MM-DD.`);
  }
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime()) || parsed.getFullYear() < 1950) {
    throw new Error(`Enter a realistic ${label.toLowerCase()}.`);
  }
  return value;
}

function optionalPhone(label: string, raw: string) {
  const value = raw.trim();
  if (!value || value === "—" || value.toLowerCase() === "not set") return "";
  if (!isValidMobile(value)) {
    throw new Error(`Enter a valid ${label} mobile number.`);
  }
  return formatPhone(value);
}

/** Self-service profile update for contact + personal details. */
export function updateEmployeeProfile(
  employeeId: string,
  patch: EmployeeProfilePatch,
): Employee {
  const index = employees.findIndex((person) => person.id === employeeId);
  if (index < 0) throw new Error("Employee not found.");

  const current = employees[index];
  const firstName = (patch.firstName ?? current.firstName).trim();
  const middleName = (patch.middleName ?? current.middleName).trim();
  const lastName = (patch.lastName ?? current.lastName).trim();
  if (!firstName || !lastName) {
    throw new Error("First and last name are required.");
  }
  const displayName =
    (patch.displayName ?? current.displayName).trim() ||
    `${firstName} ${lastName}`.trim();

  const phoneRaw = (patch.phone ?? current.phone).trim();
  if (!isValidMobile(phoneRaw)) {
    throw new Error("Enter a valid 10-digit Indian mobile number.");
  }
  const phone = formatPhone(phoneRaw);

  const phoneTaken = employees.some(
    (person) => person.id !== employeeId && phonesMatch(person.phone, phone),
  );
  if (phoneTaken) {
    throw new Error("That mobile number is already used by another employee.");
  }

  const personalEmail = (patch.personalEmail ?? current.personalEmail).trim();
  if (personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail)) {
    throw new Error("Enter a valid personal email.");
  }

  const address = (patch.address ?? current.address).trim();
  if (address.length < 8) {
    throw new Error("Current address should be at least 8 characters.");
  }
  const permanentAddress = (patch.permanentAddress ?? current.permanentAddress).trim() || address;

  const dateOfBirth = requireDate(
    "Date of birth",
    (patch.dateOfBirth ?? current.dateOfBirth).trim(),
  );
  const officialDateOfBirth = requireDate(
    "Official date of birth",
    (patch.officialDateOfBirth ?? current.officialDateOfBirth ?? dateOfBirth).trim(),
  );

  const gender = (patch.gender ?? current.gender).trim() || current.gender;
  const bloodGroup = (patch.bloodGroup ?? current.bloodGroup).trim() || current.bloodGroup;
  const maritalStatus =
    (patch.maritalStatus ?? current.maritalStatus).trim() || current.maritalStatus;
  const nationality = (patch.nationality ?? current.nationality).trim() || "India";

  let marriageDate =
    patch.marriageDate !== undefined ? patch.marriageDate : current.marriageDate;
  if (marriageDate) {
    marriageDate = requireDate("Marriage date", marriageDate.trim());
  } else if (maritalStatus !== "Married") {
    marriageDate = null;
  }

  let workMode = current.workMode;
  if (patch.workMode) {
    if (!WORK_MODES.includes(patch.workMode)) {
      throw new Error("Work mode must be Office, Hybrid, or Remote.");
    }
    workMode = patch.workMode;
  }

  const emergencyName = (
    patch.emergencyContact?.name ?? current.emergencyContact.name
  ).trim();
  const emergencyRelation = (
    patch.emergencyContact?.relation ?? current.emergencyContact.relation
  ).trim();
  const emergencyPhoneRaw = (
    patch.emergencyContact?.phone ?? current.emergencyContact.phone
  ).trim();
  if (!emergencyName || !emergencyRelation) {
    throw new Error("Guardian / emergency contact name and relation are required.");
  }
  const emergencyPhone =
    emergencyPhoneRaw === "—"
      ? "—"
      : optionalPhone("emergency contact", emergencyPhoneRaw) ||
        (() => {
          throw new Error("Enter a valid emergency contact mobile number.");
        })();

  const localName = (
    patch.localEmergencyContact?.name ?? current.localEmergencyContact.name
  ).trim();
  const localRelation = (
    patch.localEmergencyContact?.relation ?? current.localEmergencyContact.relation
  ).trim();
  const localPhone = optionalPhone(
    "local emergency contact",
    patch.localEmergencyContact?.phone ?? current.localEmergencyContact.phone,
  );

  const updated: Employee = {
    ...current,
    firstName,
    middleName,
    lastName,
    displayName,
    phone,
    personalEmail,
    workPhone: optionalPhone("work", patch.workPhone ?? current.workPhone),
    residencePhone: optionalPhone(
      "residence",
      patch.residencePhone ?? current.residencePhone,
    ),
    address,
    permanentAddress,
    dateOfBirth,
    officialDateOfBirth,
    gender,
    bloodGroup,
    maritalStatus,
    marriageDate,
    nationality,
    physicallyHandicapped:
      patch.physicallyHandicapped ?? current.physicallyHandicapped,
    workMode,
    professionalSummary: (
      patch.professionalSummary ?? current.professionalSummary
    ).trim(),
    experience: patch.experience ?? current.experience,
    education: patch.education ?? current.education,
    relations: patch.relations ?? current.relations,
    avatarInitials:
      `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase() ||
      current.avatarInitials,
    emergencyContact: {
      name: emergencyName,
      relation: emergencyRelation,
      phone: emergencyPhone,
    },
    localEmergencyContact: {
      name: localName,
      relation: localRelation,
      phone: localPhone,
    },
  };

  employees[index] = updated;
  syncLoginIdentityForEmployee(employeeId);
  return updated;
}

/** Keep login accounts aligned with employee name / mobile. */
export function syncLoginIdentityForEmployee(employeeId: string) {
  const employee = findEmployee(employeeId);
  if (!employee) return;
  const name = (employee.displayName || `${employee.firstName} ${employee.lastName}`).trim();
  for (let i = 0; i < demoAccounts.length; i += 1) {
    if (demoAccounts[i].employeeId !== employeeId) continue;
    demoAccounts[i] = {
      ...demoAccounts[i],
      name,
      phone: employee.phone,
    };
  }
}

export function presentEmployee(
  employee: Employee,
  viewer: AuthUser,
): EmployeeRecord {
  // Admin roles only unlock private fields inside their own company (Super Admin: all).
  const sameTenant =
    isSuperAdminRole(viewer.role, viewer.roles) ||
    (viewer.companyId || DEFAULT_COMPANY_ID) === (employee.companyId || DEFAULT_COMPANY_ID);
  const canViewPrivate =
    (isAdminRole(viewer.role, viewer.roles) && sameTenant) || viewer.employeeId === employee.id;
  if (canViewPrivate) {
    return { ...employee, canViewPrivate: true };
  }
  return {
    ...employee,
    canViewPrivate: false,
    compensation: null,
    gender: "Restricted",
    bloodGroup: "Restricted",
    maritalStatus: "Restricted",
    marriageDate: null,
    address: "Restricted",
    permanentAddress: "Restricted",
    personalEmail: "Restricted",
    residencePhone: "",
    professionalSummary: "",
    experience: [],
    education: [],
    relations: [],
    identityDocs: [],
    emergencyContact: { name: "Restricted", relation: "—", phone: "—" },
    localEmergencyContact: { name: "", relation: "", phone: "" },
    pan: "Restricted",
    uan: "Restricted",
    aadhaarMasked: "Restricted",
    pfNumber: "Restricted",
    bank: { name: "—", accountMasked: "•••• ••••", ifsc: "—" },
    documents: [],
  };
}

export function findAccountByEmail(email: string) {
  return demoAccounts.find(
    (account) => account.email.toLowerCase() === email.toLowerCase(),
  );
}

/** Resolve login account by registered mobile (AuthUser.phone or linked employee). */
export function findAccountByPhone(phone: string): AuthUser | null {
  for (const account of demoAccounts) {
    const linked = findEmployee(account.employeeId);
    const candidate = account.phone || linked?.phone || "";
    if (candidate && phonesMatch(candidate, phone)) {
      return {
        ...account,
        phone: account.phone || linked?.phone || "",
      };
    }
  }
  return null;
}

/** Attach employee phones onto demo accounts (runs once after roster hire). */
function syncDemoAccountPhones() {
  for (let i = 0; i < demoAccounts.length; i += 1) {
    const account = demoAccounts[i];
    const linked = findEmployee(account.employeeId);
    if (linked?.phone) {
      demoAccounts[i] = { ...account, phone: linked.phone };
    } else if (!account.phone) {
      const serial = Number(account.employeeId.replace(/\D/g, "")) || i + 1;
      demoAccounts[i] = { ...account, phone: seedPhoneFromSerial(1000 + serial) };
    }
  }
}

syncDemoAccountPhones();

const defaultBalances: LeaveBalance[] = [
  { type: "Casual leave", entitled: 12, used: 0, remaining: 12 },
  { type: "Sick leave", entitled: 10, used: 0, remaining: 10 },
  { type: "Earned leave", entitled: 18, used: 0, remaining: 18 },
];

export const leaveBalancesByEmployee: Record<string, LeaveBalance[]> = {
  "emp-001": [
    { type: "Casual leave", entitled: 12, used: 3, remaining: 9 },
    { type: "Sick leave", entitled: 10, used: 1, remaining: 9 },
    { type: "Earned leave", entitled: 18, used: 6, remaining: 12 },
  ],
  "emp-002": [
    { type: "Casual leave", entitled: 12, used: 4, remaining: 8 },
    { type: "Sick leave", entitled: 10, used: 2, remaining: 8 },
    { type: "Earned leave", entitled: 18, used: 5, remaining: 13 },
  ],
  "emp-003": [
    { type: "Casual leave", entitled: 12, used: 2, remaining: 10 },
    { type: "Sick leave", entitled: 10, used: 0, remaining: 10 },
    { type: "Earned leave", entitled: 18, used: 4, remaining: 14 },
  ],
  "emp-004": [
    { type: "Casual leave", entitled: 12, used: 1, remaining: 11 },
    { type: "Sick leave", entitled: 10, used: 0, remaining: 10 },
    { type: "Earned leave", entitled: 18, used: 5, remaining: 13 },
  ],
  "emp-006": [
    { type: "Casual leave", entitled: 12, used: 2, remaining: 10 },
    { type: "Sick leave", entitled: 10, used: 1, remaining: 9 },
    { type: "Earned leave", entitled: 18, used: 0, remaining: 18 },
  ],
  "emp-007": [
    { type: "Casual leave", entitled: 12, used: 1, remaining: 11 },
    { type: "Sick leave", entitled: 10, used: 2, remaining: 8 },
    { type: "Earned leave", entitled: 18, used: 1, remaining: 17 },
  ],
};

export function balancesFor(employeeId: string) {
  if (!leaveBalancesByEmployee[employeeId]) {
    leaveBalancesByEmployee[employeeId] = defaultBalances.map((row) => ({ ...row }));
  }
  return leaveBalancesByEmployee[employeeId];
}

/** Remaining days after approved use and days already waiting on a decision. */
export function availableBalancesFor(employeeId: string) {
  const rows = balancesFor(employeeId).map((row) => ({ ...row }));
  for (const request of leaveRequests) {
    if (request.employeeId !== employeeId || request.status !== "pending") continue;
    const label = leaveBalanceLabel(request.type);
    if (!label) continue;
    const row = rows.find((item) => item.type === label);
    if (!row) continue;
    row.remaining = Math.max(0, row.remaining - request.days);
  }
  return rows;
}

export const leaveRequests: LeaveRequest[] = [
  {
    id: "leave-001",
    employeeId: "emp-004",
    employeeName: "Dhaval Jain",
    type: "earned",
    from: "2026-03-16",
    to: "2026-03-20",
    days: 5,
    reason: "Family wedding in Indore. Travel on the 16th, ceremony on the 18th.",
    status: "approved",
    submittedAt: "2026-03-01T09:20:00.000Z",
    decidedAt: "2026-03-02T10:00:00.000Z",
    approverId: "emp-001",
    approverName: "Harsh Dubey",
    approverComment: "Approved. Pipelines covered by Aditya and Aman.",
  },
  {
    id: "leave-002",
    employeeId: "emp-003",
    employeeName: "Sourabh Kosti",
    type: "casual",
    from: "2026-03-24",
    to: "2026-03-24",
    days: 1,
    reason: "Personal appointment in the afternoon. Sprint tasks are already in review.",
    status: "pending",
    submittedAt: "2026-03-18T11:05:00.000Z",
    decidedAt: null,
    approverId: "emp-001",
    approverName: "Harsh Dubey",
    approverComment: null,
  },
  {
    id: "leave-003",
    employeeId: "emp-007",
    employeeName: "Anuj Manjhi",
    type: "sick",
    from: "2026-03-10",
    to: "2026-03-11",
    days: 2,
    reason: "Fever and a doctor-advised rest day. Infra tickets handed to Priyanshi.",
    status: "approved",
    submittedAt: "2026-03-10T07:40:00.000Z",
    decidedAt: "2026-03-10T08:10:00.000Z",
    approverId: "emp-001",
    approverName: "Harsh Dubey",
    approverComment: "Approved. Feel better — skip standup.",
  },
  {
    id: "leave-004",
    employeeId: "emp-006",
    employeeName: "Aman Soni",
    type: "casual",
    from: "2026-03-27",
    to: "2026-03-27",
    days: 1,
    reason: "Bank paperwork for salary account change.",
    status: "rejected",
    submittedAt: "2026-03-12T14:15:00.000Z",
    decidedAt: "2026-03-12T16:00:00.000Z",
    approverId: "emp-002",
    approverName: "Jeet Kumar Narekar",
    approverComment: "Release freeze that afternoon. Please move this to the 31st.",
  },
  {
    id: "leave-005",
    employeeId: "emp-002",
    employeeName: "Jeet Kumar Narekar",
    type: "earned",
    from: "2026-04-02",
    to: "2026-04-04",
    days: 3,
    reason: "School admission week. Sourabh will cover standups for my reports.",
    status: "pending",
    submittedAt: "2026-03-17T16:30:00.000Z",
    decidedAt: null,
    approverId: "emp-001",
    approverName: "Harsh Dubey",
    approverComment: null,
  },
  {
    id: "leave-006",
    employeeId: "emp-010",
    employeeName: "Himanshi Joshi",
    type: "casual",
    from: "2026-03-06",
    to: "2026-03-06",
    days: 1,
    reason: "Passport appointment in Indore.",
    status: "approved",
    submittedAt: "2026-02-26T10:12:00.000Z",
    decidedAt: "2026-02-26T12:00:00.000Z",
    approverId: "emp-002",
    approverName: "Jeet Kumar Narekar",
    approverComment: "Approved.",
  },
  {
    id: "leave-007",
    employeeId: "emp-014",
    employeeName: "Praveen Mewada",
    type: "sick",
    from: "2026-03-19",
    to: "2026-03-19",
    days: 1,
    reason: "Migraine. On-call handed to Ritik.",
    status: "pending",
    submittedAt: "2026-03-18T08:05:00.000Z",
    decidedAt: null,
    approverId: "emp-002",
    approverName: "Jeet Kumar Narekar",
    approverComment: null,
  },
];

function clock(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

const attendanceOverlays = new Map<string, Map<string, Partial<AttendanceDay>>>();

function hoursBetween(checkIn: string, checkOut: string) {
  const [inHour, inMinute] = checkIn.split(":").map(Number);
  const [outHour, outMinute] = checkOut.split(":").map(Number);
  const minutes = outHour * 60 + outMinute - (inHour * 60 + inMinute);
  return Math.round((minutes / 60) * 10) / 10;
}

function onApprovedLeave(employeeId: string, date: string) {
  return leaveRequests.some(
    (request) =>
      request.employeeId === employeeId &&
      request.status === "approved" &&
      request.from <= date &&
      request.to >= date,
  );
}

export function holidaysForCompany(companyId?: string | null) {
  const company = companyId || DEFAULT_COMPANY_ID;
  return holidays
    .filter((holiday) => !holiday.companyId || holiday.companyId === company)
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

export function addHoliday(input: {
  companyId: string;
  date: string;
  name: string;
  type: Holiday["type"];
  location?: string;
}) {
  const date = input.date.trim();
  const name = input.name.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Pick a valid holiday date.");
  if (name.length < 2) throw new Error("Add a holiday name.");
  if (!["national", "regional", "optional"].includes(input.type)) {
    throw new Error("Pick national, regional, or optional.");
  }
  const duplicate = holidaysForCompany(input.companyId).find(
    (holiday) => holiday.date === date && holiday.name.toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) throw new Error("That holiday is already on the calendar.");
  const holiday: Holiday = {
    id: `hol-${Date.now()}`,
    date,
    name,
    type: input.type,
    location: input.location?.trim() || "All locations",
    companyId: input.companyId,
  };
  holidays.push(holiday);
  holidays.sort((a, b) => a.date.localeCompare(b.date));
  return holiday;
}

export function attendanceRecordedInMonth(employeeId: string, month: string) {
  const overlay = attendanceOverlays.get(employeeId);
  if (overlay) {
    for (const date of overlay.keys()) {
      if (date.startsWith(month)) return true;
    }
  }
  return attendanceRequests.some(
    (request) =>
      request.employeeId === employeeId &&
      request.date.startsWith(month) &&
      request.status === "approved",
  );
}

export function getAttendance(employeeId: string, month = asOfMonth()): AttendanceSummary {
  const employee = findEmployee(employeeId);
  const shift = employee?.shift ?? "General · 09:30–18:30 IST";
  const today = asOfDate();
  const days: AttendanceDay[] = [];
  const lastDay = daysInMonth(month);
  const companyHolidays = holidaysForCompany(employee?.companyId);

  for (let day = 1; day <= lastDay; day += 1) {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    const weekday = new Date(`${date}T12:00:00`).getDay();
    if (weekday === 0 || weekday === 6) {
      days.push({
        date,
        status: "weekend",
        checkIn: null,
        checkOut: null,
        workHours: null,
        shift,
        lateMinutes: 0,
      });
      continue;
    }
    if (companyHolidays.some((item) => item.date === date && item.type !== "optional")) {
      days.push({
        date,
        status: "holiday",
        checkIn: null,
        checkOut: null,
        workHours: null,
        shift,
        lateMinutes: 0,
      });
      continue;
    }
    if (date > today) {
      days.push({
        date,
        status: "absent",
        checkIn: null,
        checkOut: null,
        workHours: null,
        shift,
        lateMinutes: 0,
        note: "Upcoming",
      });
      continue;
    }
    if (onApprovedLeave(employeeId, date)) {
      days.push({
        date,
        status: "leave",
        checkIn: null,
        checkOut: null,
        workHours: null,
        shift,
        lateMinutes: 0,
      });
      continue;
    }
    days.push({
      date,
      status: "absent",
      checkIn: null,
      checkOut: null,
      workHours: null,
      shift,
      lateMinutes: 0,
      note: date === today ? "Not in yet" : undefined,
    });
  }

  const overlay = attendanceOverlays.get(employeeId);
  if (overlay) {
    for (const [date, patch] of overlay) {
      if (!date.startsWith(month)) continue;
      const index = days.findIndex((day) => day.date === date);
      if (index >= 0) {
        const next = { ...days[index], ...patch };
        if (!("note" in patch) && next.status !== "absent") next.note = undefined;
        days[index] = next;
      } else {
        days.push({ date, status: "present", checkIn: null, checkOut: null, workHours: null, shift, lateMinutes: 0, ...patch });
      }
    }
    days.sort((a, b) => a.date.localeCompare(b.date));
  }

  const counted = days.filter((day) => day.date <= today && day.note !== "Upcoming");
  const worked = counted.filter((day) => day.workHours != null);
  const averageHours = worked.length
    ? Math.round(
        (worked.reduce((sum, day) => sum + (day.workHours ?? 0), 0) /
          worked.length) *
          10,
      ) / 10
    : 0;

  return {
    employeeId,
    month,
    presentDays: counted.filter((day) => day.status === "present").length,
    absentDays: counted.filter((day) => day.status === "absent").length,
    leaveDays: counted.filter((day) => day.status === "leave").length,
    halfDays: counted.filter((day) => day.status === "half_day").length,
    lateDays: counted.filter((day) => day.lateMinutes > 0).length,
    holidayDays: counted.filter((day) => day.status === "holiday").length,
    averageHours,
    shift,
    days,
  };
}

export function attendanceMonthLabel(month = asOfMonth()) {
  return monthLabel(month);
}

export const holidays: Holiday[] = [
  { id: "h1", date: "2026-01-01", name: "New Year", type: "optional", location: "All locations" },
  { id: "h2", date: "2026-01-26", name: "Republic Day", type: "national", location: "All locations" },
  { id: "h3", date: "2026-03-03", name: "Holi", type: "national", location: "All locations" },
  { id: "h4", date: "2026-03-19", name: "Ugadi", type: "regional", location: "Bengaluru, Hyderabad, Pune" },
  { id: "h5", date: "2026-04-03", name: "Good Friday", type: "national", location: "All locations" },
  { id: "h6", date: "2026-05-01", name: "Labour Day", type: "regional", location: "All locations" },
  { id: "h7", date: "2026-08-15", name: "Independence Day", type: "national", location: "All locations" },
  { id: "h8", date: "2026-10-02", name: "Gandhi Jayanti", type: "national", location: "All locations" },
  { id: "h9", date: "2026-10-20", name: "Dussehra", type: "national", location: "All locations" },
  { id: "h10", date: "2026-11-08", name: "Diwali", type: "national", location: "All locations" },
  { id: "h11", date: "2026-11-09", name: "Diwali (day 2)", type: "optional", location: "All locations" },
  { id: "h12", date: "2026-12-25", name: "Christmas", type: "national", location: "All locations" },
  { id: "h13", date: "2027-01-01", name: "New Year", type: "optional", location: "All locations" },
  { id: "h14", date: "2027-01-26", name: "Republic Day", type: "national", location: "All locations" },
  { id: "h15", date: "2027-08-15", name: "Independence Day", type: "national", location: "All locations" },
  { id: "h16", date: "2027-10-02", name: "Gandhi Jayanti", type: "national", location: "All locations" },
  { id: "h17", date: "2027-12-25", name: "Christmas", type: "national", location: "All locations" },
];

const SEED_HOLIDAYS = holidays.map((row) => ({ ...row }));

function topUpHolidays() {
  const have = new Set(holidays.map((row) => row.id));
  for (const seed of SEED_HOLIDAYS) {
    if (!have.has(seed.id)) holidays.push({ ...seed });
  }
}

type ClockSession = {
  mode: "office" | "wfh" | "onduty";
  checkIn: string | null;
  checkOut: string | null;
  date?: string;
};

const clockSessions = new Map<string, ClockSession>();

export const attendanceRequests: AttendanceRequest[] = [
  {
    id: "att-req-1",
    employeeId: "emp-003",
    employeeName: "Sourabh Kosti",
    date: "2026-03-13",
    kind: "missing_punch",
    note: "VPN dropped before checkout. I worked until 18:40.",
    requestedIn: "09:28",
    requestedOut: "18:40",
    status: "pending",
    submittedAt: "2026-03-14T09:00:00.000Z",
    decidedAt: null,
    approverName: null,
    approverComment: null,
  },
];

const SEED_LEAVE = leaveRequests.map((row) => ({ ...row }));
const SEED_ATTENDANCE_REQUESTS = attendanceRequests.map((row) => ({ ...row }));
const SEED_TEMPLATE_MONTH = "2026-03";

/**
 * Demo leave and attendance requests follow the current month so December
 * calculations include them. User-created records keep the dates they were saved with.
 */
export function rebaseSeedCalendar() {
  const delta = monthDiff(SEED_TEMPLATE_MONTH, asOfMonth());
  for (const seed of SEED_LEAVE) {
    let row = leaveRequests.find((item) => item.id === seed.id);
    if (!row) {
      row = { ...seed };
      leaveRequests.push(row);
    }
    row.from = shiftIsoByMonths(seed.from, delta);
    row.to = shiftIsoByMonths(seed.to, delta);
    row.submittedAt = shiftIsoByMonths(seed.submittedAt, delta);
    row.decidedAt = seed.decidedAt ? shiftIsoByMonths(seed.decidedAt, delta) : row.decidedAt;
  }
  for (const seed of SEED_ATTENDANCE_REQUESTS) {
    let row = attendanceRequests.find((item) => item.id === seed.id);
    if (!row) {
      row = { ...seed };
      attendanceRequests.push(row);
    }
    row.date = shiftIsoByMonths(seed.date, delta);
    row.submittedAt = shiftIsoByMonths(seed.submittedAt, delta);
    if (seed.decidedAt) row.decidedAt = shiftIsoByMonths(seed.decidedAt, delta);
  }
}

rebaseSeedCalendar();

function leaveBalanceLabel(type: LeaveType) {
  if (type === "casual") return "Casual leave";
  if (type === "sick") return "Sick leave";
  if (type === "earned") return "Earned leave";
  if (type === "maternity") return "Maternity leave";
  if (type === "paternity") return "Paternity leave";
  if (type === "comp_off") return "Comp off";
  return null;
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const stamp = new Date(Date.UTC(year, month - 1, day));
  return (
    stamp.getUTCFullYear() === year &&
    stamp.getUTCMonth() === month - 1 &&
    stamp.getUTCDate() === day
  );
}

function countLeaveDays(from: string, to: string, companyId?: string | null) {
  return countLeaveWorkingDays(from, to, holidaysForCompany(companyId));
}

export function syncLeaveStatuses() {
  const today = asOfDate();
  for (const employee of employees) {
    const covering = leaveRequests.some(
      (request) =>
        request.employeeId === employee.id &&
        request.status === "approved" &&
        request.from <= today &&
        request.to >= today,
    );
    if (employee.status === "exited") continue;
    if (covering) employee.status = "on_leave";
    else if (employee.status === "on_leave") employee.status = "active";
  }
}

function leaveRangesOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string) {
  return aFrom <= bTo && bFrom <= aTo;
}

function nowClock() {
  const stamp = new Date();
  return clock(stamp.getHours(), stamp.getMinutes());
}

function patchAttendanceDay(employeeId: string, date: string, patch: Partial<AttendanceDay>) {
  const current = attendanceOverlays.get(employeeId) ?? new Map<string, Partial<AttendanceDay>>();
  current.set(date, { ...(current.get(date) ?? {}), ...patch });
  attendanceOverlays.set(employeeId, current);
}

export function getClockSession(employeeId: string): ClockSession {
  const session = clockSessions.get(employeeId);
  if (!session || session.date !== asOfDate()) {
    return { mode: "office", checkIn: null, checkOut: null, date: asOfDate() };
  }
  return session;
}

export async function clockAction(
  employeeId: string,
  action: "clock_in" | "clock_out" | "wfh" | "onduty",
  evidence?: { latitude?: number; longitude?: number; selfie?: string; device?: boolean },
) {
  const { assertClockEvidence, recordOvertime, shiftFor } = await import("@/lib/workplace");
  const employee = findEmployee(employeeId);
  if (!employee) throw new Error("Employee not found.");
  if (employee.status === "exited") throw new Error("This person has exited and cannot clock in.");
  const session = { ...getClockSession(employeeId), date: asOfDate() };
  if (action === "clock_in") session.mode = "office";
  if (action === "wfh") session.mode = "wfh";
  if (action === "onduty") session.mode = "onduty";
  const startingPunch = action === "clock_in" || ((action === "wfh" || action === "onduty") && (!session.checkIn || session.checkOut));
  if (startingPunch) {
    if (session.checkIn && !session.checkOut) throw new Error("You are already clocked in.");
    if (!evidence?.device) assertClockEvidence(employeeId, "clock_in", { ...evidence, mode: session.mode });
    session.checkIn = nowClock();
    session.checkOut = null;
  }
  if (action === "clock_out") {
    if (!session.checkIn || session.checkOut) throw new Error("Clock in before you clock out.");
    if (!evidence?.device) assertClockEvidence(employeeId, "clock_out", { ...evidence, mode: session.mode });
    session.checkOut = nowClock();
    recordOvertime(employeeId, session.checkIn, session.checkOut);
  }
  clockSessions.set(employeeId, session);

  if (session.checkIn) {
    const shift = shiftFor(employeeId);
    const lateMinutes = Math.max(
      0,
      Number(session.checkIn.slice(0, 2)) * 60 +
        Number(session.checkIn.slice(3, 5)) -
        (Number(shift.start.slice(0, 2)) * 60 + Number(shift.start.slice(3, 5))),
    );
    patchAttendanceDay(employeeId, asOfDate(), {
      status: "present",
      checkIn: session.checkIn,
      checkOut: session.checkOut,
      workHours: session.checkOut ? hoursBetween(session.checkIn, session.checkOut) : null,
      lateMinutes,
      note: undefined,
      shift:
        session.mode === "wfh"
          ? "Work from home · 09:30–18:30 IST"
          : session.mode === "onduty"
            ? "On duty · 09:30–18:30 IST"
            : `${shift.name} · ${shift.start}–${shift.end} IST`,
    });
  }

  return { session, summary: getAttendance(employeeId) };
}

export function applyLeave(input: {
  employeeId: string;
  type: LeaveType;
  from: string;
  to: string;
  reason: string;
}) {
  const employee = findEmployee(input.employeeId);
  if (!employee) throw new Error("Employee not found.");
  if (!["casual", "sick", "earned", "unpaid", "maternity", "paternity", "comp_off"].includes(input.type)) {
    throw new Error("Pick a valid leave type.");
  }
  if (input.type === "maternity" && employee.gender !== "Female") {
    throw new Error("Maternity leave is available for women.");
  }
  if (input.type === "paternity" && employee.gender !== "Male") {
    throw new Error("Paternity leave is available for men.");
  }
  const from = input.from.trim();
  const to = input.to.trim() || from;
  if (!isIsoDate(from) || !isIsoDate(to)) throw new Error("Pick valid leave dates.");
  if (to < from) throw new Error("The end date cannot be before the start date.");
  const days = countLeaveDays(from, to, employee.companyId);
  if (days < 1) throw new Error("Pick working days that are not already holidays.");
  const reason = input.reason.trim();
  if (reason.length < 5) throw new Error("Add a short reason for the leave.");
  const overlap = leaveRequests.find(
    (item) =>
      item.employeeId === employee.id &&
      (item.status === "pending" || item.status === "approved") &&
      leaveRangesOverlap(from, to, item.from, item.to),
  );
  if (overlap) {
    throw new Error(`You already have ${overlap.status} leave from ${overlap.from} to ${overlap.to}.`);
  }
  const label = leaveBalanceLabel(input.type);
  if (label) {
    const balances = availableBalancesFor(employee.id);
    const row = balances.find((item) => item.type === label);
    if (!row || row.remaining < days) {
      throw new Error(`Not enough ${label.toLowerCase()} for ${days} day${days === 1 ? "" : "s"}.`);
    }
  }
  const manager = employee.managerId ? findEmployee(employee.managerId) : null;
  const request: LeaveRequest = {
    id: `leave-${Date.now()}`,
    employeeId: employee.id,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    type: input.type,
    from,
    to,
    days,
    reason,
    status: "pending",
    submittedAt: `${asOfDate()}T${new Date().toISOString().slice(11, 19)}.000Z`,
    decidedAt: null,
    approverId: manager?.id ?? null,
    approverName: manager ? `${manager.firstName} ${manager.lastName}` : "People Operations",
    approverComment: null,
  };
  leaveRequests.unshift(request);
  return request;
}

/** Approvers can only act on requests from their own company (Super Admin: any). */
function assertSameTenant(actor: AuthUser, employeeId: string, message: string) {
  if (isSuperAdminRole(actor.role, actor.roles)) return;
  const company = findEmployee(employeeId)?.companyId || DEFAULT_COMPANY_ID;
  if ((actor.companyId || DEFAULT_COMPANY_ID) !== company) throw new Error(message);
}

export function decideLeave(input: {
  requestId: string;
  decision: "approved" | "rejected" | "cancelled";
  actor: AuthUser;
  comment?: string;
}) {
  const request = leaveRequests.find((item) => item.id === input.requestId);
  if (!request) throw new Error("Leave request not found.");
  assertSameTenant(input.actor, request.employeeId, "Leave request not found.");
  if (!["approved", "rejected", "cancelled"].includes(input.decision)) {
    throw new Error("Choose approve, reject, or cancel.");
  }
  if (request.status !== "pending") throw new Error(`That request is already ${request.status}.`);

  if (input.decision === "cancelled") {
    if (request.employeeId !== input.actor.employeeId) {
      throw new Error("Only the requester can cancel this leave.");
    }
    request.status = "cancelled";
    request.decidedAt = `${asOfDate()}T${new Date().toISOString().slice(11, 19)}.000Z`;
    request.approverComment = input.comment?.trim() || "Cancelled by the requester.";
    syncLeaveStatuses();
    return request;
  }

  if (request.employeeId === input.actor.employeeId) {
    throw new Error("Someone else must approve your own leave.");
  }
  if (!canDecideLeave(input.actor, request.employeeId)) {
    throw new Error("You are not the approver for this leave.");
  }

  if (input.decision === "approved") {
    const label = leaveBalanceLabel(request.type);
    if (label) {
      const balances = balancesFor(request.employeeId);
      const row = balances.find((item) => item.type === label);
      if (!row || row.remaining < request.days) {
        throw new Error(`Not enough ${label.toLowerCase()} left to approve.`);
      }
      row.used += request.days;
      row.remaining = Math.max(0, row.entitled - row.used);
    }
  }

  request.status = input.decision;
  request.decidedAt = `${asOfDate()}T${new Date().toISOString().slice(11, 19)}.000Z`;
  request.approverId = input.actor.employeeId;
  request.approverName = input.actor.name;
  request.approverComment =
    input.comment?.trim() ||
    (input.decision === "approved" ? "Approved." : "Rejected.");
  syncLeaveStatuses();
  return request;
}

export function submitAttendanceRequest(input: {
  employeeId: string;
  date: string;
  kind: AttendanceRequest["kind"];
  note: string;
  requestedIn?: string;
  requestedOut?: string;
}) {
  const employee = findEmployee(input.employeeId);
  if (!employee) throw new Error("Employee not found.");
  const note = input.note.trim();
  if (note.length < 5) throw new Error("Add a short note for the request.");
  const request: AttendanceRequest = {
    id: `att-req-${Date.now()}`,
    employeeId: employee.id,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    date: input.date,
    kind: input.kind,
    note,
    requestedIn: input.requestedIn?.trim() || null,
    requestedOut: input.requestedOut?.trim() || null,
    status: "pending",
    submittedAt: `${asOfDate()}T${new Date().toISOString().slice(11, 19)}.000Z`,
    decidedAt: null,
    approverName: null,
    approverComment: null,
  };
  attendanceRequests.unshift(request);
  return request;
}

export function decideAttendanceRequest(input: {
  requestId: string;
  decision: "approved" | "rejected";
  actor: AuthUser;
  comment?: string;
}) {
  const request = attendanceRequests.find((item) => item.id === input.requestId);
  if (!request) throw new Error("Attendance request not found.");
  assertSameTenant(input.actor, request.employeeId, "Attendance request not found.");
  if (request.status !== "pending") throw new Error("That request is already closed.");
  if (request.employeeId === input.actor.employeeId) {
    throw new Error("You cannot approve your own attendance request.");
  }

  const employee = findEmployee(request.employeeId);
  const canDecide =
    isAdminRole(input.actor.role, input.actor.roles) ||
    input.actor.employeeId === employee?.managerId;
  if (!canDecide) throw new Error("You are not the approver for this request.");

  if (input.decision === "approved") {
    const checkIn = request.requestedIn;
    const checkOut = request.requestedOut;
    patchAttendanceDay(request.employeeId, request.date, {
      status: "present",
      checkIn,
      checkOut,
      workHours: checkIn && checkOut ? hoursBetween(checkIn, checkOut) : null,
      lateMinutes: 0,
      shift:
        request.kind === "work_from_home"
          ? "Work from home · 09:30–18:30 IST"
          : request.kind === "on_duty"
            ? "On duty · 09:30–18:30 IST"
            : employee?.shift,
    });
  }

  request.status = input.decision;
  request.decidedAt = `${asOfDate()}T${new Date().toISOString().slice(11, 19)}.000Z`;
  request.approverName = input.actor.name;
  request.approverComment =
    input.comment?.trim() ||
    (input.decision === "approved" ? "Approved." : "Rejected.");
  return request;
}
