/**
 * Extra demo people for every company: a realistic admin team (HR, payroll, finance, IT,
 * compliance, managers) plus regular employees. Roles are per person and always stay inside
 * the person's own company (see `tenant.ts`). Seed only; `data.ts` turns each row into an
 * employee record and a login.
 */
export type ExtraPerson = {
  id: string;
  code: string;
  companyId: string;
  first: string;
  last: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  location: string;
  joinDate: string;
  status: "active" | "probation";
  managerId: string | null;
  grade: string;
  workMode: "Office" | "Hybrid" | "Remote";
  costCenter: string;
  basic: number;
  roles: string[];
  /** Position in the company list, used for stable placeholder details. */
  index: number;
};

type Row = [
  key: string,
  first: string,
  last: string,
  department: string,
  designation: string,
  grade: string,
  managerKey: string | null,
  roles: string[],
  basic: number,
];

type CompanySpec = {
  companyId: string;
  domain: string;
  location: string;
  codePrefix: string;
  idPrefix: string;
  phonePrefix: string;
  costPrefix: string;
  startNumber: number;
  rows: Row[];
};

const EMP = "employee";

const NORTHPEAK: CompanySpec = {
  companyId: "co-northpeak",
  domain: "northpeak.demo",
  location: "Pune",
  codePrefix: "NP",
  idPrefix: "emp-np-",
  phonePrefix: "+91 98700 11",
  costPrefix: "NP",
  startNumber: 3,
  rows: [
    ["003", "Rahul", "Kulkarni", "Operations", "Company Admin", "L6", null, ["company_admin"], 85000],
    ["004", "Sneha", "Joshi", "People Ops", "HR Manager", "L4", "emp-np-001", ["hr_manager", EMP], 52000],
    ["005", "Vikram", "Bhosale", "Finance", "Payroll Administrator", "L4", "emp-np-007", ["payroll_admin", EMP], 48000],
    ["006", "Anita", "Pawar", "Finance", "Payroll Approver", "L5", "emp-np-007", ["payroll_approver", EMP], 58000],
    ["007", "Sanjay", "More", "Finance", "Finance Manager", "L5", "emp-np-003", ["finance_manager", EMP], 70000],
    ["008", "Neha", "Kale", "IT", "IT Administrator", "L4", "emp-np-003", ["it_admin", EMP], 50000],
    ["009", "Amit", "Jadhav", "Engineering", "Head of Engineering", "L5", "emp-np-003", ["department_head", EMP], 75000],
    ["010", "Pooja", "Shinde", "Engineering", "Engineering Manager", "L4", "emp-np-009", ["reporting_manager", EMP], 60000],
    ["011", "Rohit", "Gaikwad", "People Ops", "Talent Acquisition Lead", "L3", "emp-np-001", ["recruiter", EMP], 38000],
    ["012", "Meghna", "Deshpande", "Compliance", "Compliance Officer", "L4", "emp-np-003", ["compliance_officer", EMP], 55000],
    ["013", "Tanmay", "Chavan", "Engineering", "Software Engineer", "L3", "emp-np-010", [EMP], 36000],
    ["014", "Isha", "Naik", "Engineering", "QA Engineer", "L2", "emp-np-010", [EMP], 30000],
    ["015", "Yash", "Wagh", "Engineering", "Software Engineer", "L3", "emp-np-019", [EMP], 36000],
    ["016", "Divya", "Rao", "Finance", "Accountant", "L2", "emp-np-007", ["expense_approver", EMP], 28000],
    ["017", "Karan", "Sawant", "IT", "Support Engineer", "L2", "emp-np-008", [EMP], 26000],
    ["018", "Shweta", "Desai", "People Ops", "HR Executive", "L2", "emp-np-004", ["hr_executive", "attendance_admin", EMP], 30000],
    ["019", "Nikhil", "Patwardhan", "Engineering", "Team Lead", "L4", "emp-np-009", ["team_lead", EMP], 55000],
    ["020", "Ritu", "Salvi", "People Ops", "Performance Lead", "L3", "emp-np-001", ["performance_manager", EMP], 42000],
  ],
};

const BRIGHTWAVE: CompanySpec = {
  companyId: "co-brightwave",
  domain: "brightwave.demo",
  location: "Bengaluru",
  codePrefix: "BW",
  idPrefix: "emp-bw-",
  phonePrefix: "+91 98800 22",
  costPrefix: "BW",
  startNumber: 3,
  rows: [
    ["003", "Suresh", "Nair", "People Ops", "HR Head", "L5", "emp-bw-001", ["hr_head", EMP], 62000],
    ["004", "Lakshmi", "Reddy", "People Ops", "HR Executive", "L2", "emp-bw-003", ["hr_executive", EMP], 30000],
    ["005", "Arvind", "Kumar", "Finance", "Payroll Administrator", "L4", "emp-bw-007", ["payroll_admin", EMP], 48000],
    ["006", "Deepa", "Menon", "Finance", "Payroll Approver", "L5", "emp-bw-007", ["payroll_approver", EMP], 58000],
    ["007", "Harish", "Gowda", "Finance", "Finance Manager", "L5", "emp-bw-001", ["finance_manager", EMP], 72000],
    ["008", "Kiran", "Rao", "IT", "IT Administrator", "L4", "emp-bw-001", ["it_admin", EMP], 50000],
    ["009", "Divya", "Bhat", "Product", "Head of Product", "L5", "emp-bw-001", ["department_head", EMP], 78000],
    ["010", "Naveen", "Shetty", "Product", "Product Manager", "L4", "emp-bw-009", ["reporting_manager", EMP], 60000],
    ["011", "Pallavi", "Hegde", "Design", "Design Lead", "L4", "emp-bw-009", ["team_lead", EMP], 52000],
    ["012", "Sandeep", "Murthy", "Product", "Product Analyst", "L2", "emp-bw-010", [EMP], 30000],
    ["013", "Ananya", "Krishnan", "Design", "UI Designer", "L3", "emp-bw-011", [EMP], 36000],
    ["014", "Varun", "Prabhu", "Engineering", "Software Engineer", "L3", "emp-bw-010", [EMP], 38000],
    ["015", "Nisha", "Joseph", "Operations", "Operations Executive", "L2", "emp-bw-001", ["attendance_admin", EMP], 27000],
    ["016", "Mohan", "Das", "Engineering", "QA Engineer", "L2", "emp-bw-010", [EMP], 28000],
    ["017", "Preeti", "Kamath", "Compliance", "Compliance Officer", "L4", "emp-bw-001", ["compliance_officer", EMP], 54000],
    ["018", "Rakesh", "Pai", "Finance", "Internal Auditor", "L3", "emp-bw-007", ["auditor", EMP], 40000],
    ["019", "Tarun", "Rao", "IT", "Helpdesk Lead", "L3", "emp-bw-008", ["helpdesk_admin", EMP], 34000],
  ],
};

const ORANGE_STAR: CompanySpec = {
  companyId: "co-odt",
  domain: "orangedatatech.com",
  location: "Indore",
  codePrefix: "ODT",
  idPrefix: "emp-od-",
  phonePrefix: "+91 90090 71",
  costPrefix: "ODT",
  startNumber: 101,
  rows: [
    ["101", "Anjali", "Verma", "HR & Admin", "HR Business Partner", "L4", "emp-021", ["hr_business_partner", EMP], 52000],
    ["102", "Rajat", "Saxena", "HR & Admin", "Attendance Executive", "L2", "emp-021", ["attendance_admin", EMP], 28000],
    ["103", "Kritika", "Bansal", "HR & Admin", "Performance Lead", "L3", "emp-021", ["performance_manager", EMP], 42000],
    ["104", "Mohit", "Agrawal", "Finance & Accounts", "Compensation Specialist", "L4", "emp-024", ["compensation_specialist", EMP], 54000],
    ["105", "Ritu", "Chouhan", "Finance & Accounts", "Accounts Executive", "L2", "emp-024", ["expense_approver", EMP], 28000],
    ["106", "Deepak", "Rathore", "IT & Infrastructure", "Helpdesk Lead", "L3", "emp-020", ["helpdesk_admin", EMP], 36000],
    ["107", "Pallavi", "Tiwari", "HR & Admin", "Recruitment Coordinator", "L2", "emp-023", ["recruitment_coordinator", EMP], 30000],
    ["108", "Nitin", "Solanki", "Software Engineering", "Software Engineer", "L3", "emp-002", [EMP], 38000],
    ["109", "Komal", "Jain", "Data Engineering", "Associate Software Engineer", "L2", "emp-002", [EMP], 30000],
    ["110", "Arpit", "Goyal", "Software Engineering", "QA Engineer", "L2", "emp-002", [EMP], 30000],
  ],
};

function tdsFor(basic: number) {
  if (basic >= 70000) return 8000;
  if (basic >= 50000) return 4500;
  if (basic >= 35000) return 2500;
  return 1200;
}

function build(spec: CompanySpec): ExtraPerson[] {
  return spec.rows.map((row, index) => {
    const [key, first, last, department, designation, grade, managerId, roles, basic] = row;
    const number = Number(key);
    const slug = `${first}.${last}`.toLowerCase().replace(/[^a-z.]+/g, "");
    return {
      id: `${spec.idPrefix}${key}`,
      code: `${spec.codePrefix}-${1000 + number}`,
      companyId: spec.companyId,
      first,
      last,
      email: `${slug}@${spec.domain}`,
      phone: `${spec.phonePrefix}${String(number).padStart(3, "0")}`,
      department,
      designation,
      location: spec.location,
      joinDate: `${2023 + (index % 3)}-${String(1 + ((index * 5) % 12)).padStart(2, "0")}-${String(3 + ((index * 7) % 24)).padStart(2, "0")}`,
      status: index % 9 === 8 ? "probation" : "active",
      managerId,
      grade,
      workMode: index % 3 === 0 ? "Office" : index % 3 === 1 ? "Hybrid" : "Remote",
      costCenter: `${spec.costPrefix}-${department.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase()}`,
      basic,
      roles,
      index: spec.startNumber + index,
    };
  });
}

export const EXTRA_PEOPLE: ExtraPerson[] = [
  ...build(NORTHPEAK),
  ...build(BRIGHTWAVE),
  ...build(ORANGE_STAR),
];

export function accountIdFor(person: ExtraPerson) {
  return `user-${person.id.replace(/^emp-/, "")}`;
}

export { tdsFor };
