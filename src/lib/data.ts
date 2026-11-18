import type {
  AttendanceSummary,
  AuthUser,
  Employee,
  LeaveBalance,
  LeaveRequest,
  Payslip,
} from "@/lib/types";

export const DEMO_PASSWORD = "password";

export const demoAccounts: AuthUser[] = [
  {
    id: "user-admin",
    email: "admin@company.com",
    name: "Asha Menon",
    role: "admin",
    employeeId: "emp-001",
  },
  {
    id: "user-mgr",
    email: "rahul@company.com",
    name: "Rahul Iyer",
    role: "manager",
    employeeId: "emp-002",
  },
  {
    id: "user-emp",
    email: "priya@company.com",
    name: "Priya Nair",
    role: "employee",
    employeeId: "emp-003",
  },
];

export const employees: Employee[] = [
  {
    id: "emp-001",
    employeeCode: "NS-1001",
    firstName: "Asha",
    lastName: "Menon",
    email: "admin@company.com",
    phone: "+91 98765 41001",
    department: "People Operations",
    designation: "HR Director",
    location: "Bengaluru",
    joinDate: "2019-03-12",
    status: "active",
    managerId: null,
    avatarInitials: "AM",
  },
  {
    id: "emp-002",
    employeeCode: "NS-1042",
    firstName: "Rahul",
    lastName: "Iyer",
    email: "rahul@company.com",
    phone: "+91 98765 41042",
    department: "Engineering",
    designation: "Engineering Manager",
    location: "Bengaluru",
    joinDate: "2020-07-01",
    status: "active",
    managerId: "emp-001",
    avatarInitials: "RI",
  },
  {
    id: "emp-003",
    employeeCode: "NS-1188",
    firstName: "Priya",
    lastName: "Nair",
    email: "priya@company.com",
    phone: "+91 98765 41188",
    department: "Engineering",
    designation: "Senior Software Engineer",
    location: "Hyderabad",
    joinDate: "2021-11-15",
    status: "active",
    managerId: "emp-002",
    avatarInitials: "PN",
  },
  {
    id: "emp-004",
    employeeCode: "NS-1203",
    firstName: "Dev",
    lastName: "Kapoor",
    email: "dev@company.com",
    phone: "+91 98765 41203",
    department: "Product",
    designation: "Product Designer",
    location: "Mumbai",
    joinDate: "2022-04-04",
    status: "on_leave",
    managerId: "emp-001",
    avatarInitials: "DK",
  },
  {
    id: "emp-005",
    employeeCode: "NS-1310",
    firstName: "Meera",
    lastName: "Shah",
    email: "meera@company.com",
    phone: "+91 98765 41310",
    department: "Finance",
    designation: "Payroll Analyst",
    location: "Pune",
    joinDate: "2023-01-09",
    status: "active",
    managerId: "emp-001",
    avatarInitials: "MS",
  },
  {
    id: "emp-006",
    employeeCode: "NS-1422",
    firstName: "Arjun",
    lastName: "Desai",
    email: "arjun@company.com",
    phone: "+91 98765 41422",
    department: "Sales",
    designation: "Account Executive",
    location: "Delhi",
    joinDate: "2024-06-17",
    status: "probation",
    managerId: "emp-001",
    avatarInitials: "AD",
  },
  {
    id: "emp-007",
    employeeCode: "NS-1455",
    firstName: "Sana",
    lastName: "Qureshi",
    email: "sana@company.com",
    phone: "+91 98765 41455",
    department: "Engineering",
    designation: "QA Engineer",
    location: "Bengaluru",
    joinDate: "2023-09-25",
    status: "active",
    managerId: "emp-002",
    avatarInitials: "SQ",
  },
  {
    id: "emp-008",
    employeeCode: "NS-1501",
    firstName: "Nikhil",
    lastName: "Rao",
    email: "nikhil@company.com",
    phone: "+91 98765 41501",
    department: "Customer Success",
    designation: "CS Manager",
    location: "Chennai",
    joinDate: "2021-02-08",
    status: "active",
    managerId: "emp-001",
    avatarInitials: "NR",
  },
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
};

export const leaveRequests: LeaveRequest[] = [
  {
    id: "leave-001",
    employeeId: "emp-004",
    employeeName: "Dev Kapoor",
    type: "earned",
    from: "2026-03-16",
    to: "2026-03-20",
    days: 5,
    reason: "Family wedding travel",
    status: "approved",
    submittedAt: "2026-03-01T09:20:00.000Z",
  },
  {
    id: "leave-002",
    employeeId: "emp-003",
    employeeName: "Priya Nair",
    type: "casual",
    from: "2026-03-24",
    to: "2026-03-24",
    days: 1,
    reason: "Personal appointment",
    status: "pending",
    submittedAt: "2026-03-18T11:05:00.000Z",
  },
  {
    id: "leave-003",
    employeeId: "emp-007",
    employeeName: "Sana Qureshi",
    type: "sick",
    from: "2026-03-10",
    to: "2026-03-11",
    days: 2,
    reason: "Recovering from fever",
    status: "approved",
    submittedAt: "2026-03-10T07:40:00.000Z",
  },
  {
    id: "leave-004",
    employeeId: "emp-006",
    employeeName: "Arjun Desai",
    type: "casual",
    from: "2026-03-27",
    to: "2026-03-27",
    days: 1,
    reason: "Bank paperwork",
    status: "rejected",
    submittedAt: "2026-03-12T14:15:00.000Z",
  },
  {
    id: "leave-005",
    employeeId: "emp-002",
    employeeName: "Rahul Iyer",
    type: "earned",
    from: "2026-04-02",
    to: "2026-04-04",
    days: 3,
    reason: "School admission week",
    status: "pending",
    submittedAt: "2026-03-17T16:30:00.000Z",
  },
];

function buildMonthDays(prefix: string): AttendanceSummary["days"] {
  const days: AttendanceSummary["days"] = [];
  for (let day = 1; day <= 20; day += 1) {
    const date = `${prefix}-${String(day).padStart(2, "0")}`;
    const weekday = new Date(date).getDay();
    if (weekday === 0 || weekday === 6) {
      days.push({
        date,
        status: "weekend",
        checkIn: null,
        checkOut: null,
        workHours: null,
      });
      continue;
    }
    if (day === 10) {
      days.push({
        date,
        status: "leave",
        checkIn: null,
        checkOut: null,
        workHours: null,
      });
      continue;
    }
    if (day === 14) {
      days.push({
        date,
        status: "half_day",
        checkIn: "09:32",
        checkOut: "13:10",
        workHours: 3.6,
      });
      continue;
    }
    days.push({
      date,
      status: "present",
      checkIn: "09:18",
      checkOut: "18:42",
      workHours: 8.7,
    });
  }
  return days;
}

export const attendanceByEmployee: Record<string, AttendanceSummary> = {
  "emp-001": {
    employeeId: "emp-001",
    month: "2026-03",
    presentDays: 14,
    absentDays: 0,
    leaveDays: 1,
    averageHours: 8.4,
    days: buildMonthDays("2026-03"),
  },
  "emp-002": {
    employeeId: "emp-002",
    month: "2026-03",
    presentDays: 13,
    absentDays: 1,
    leaveDays: 1,
    averageHours: 8.1,
    days: buildMonthDays("2026-03"),
  },
  "emp-003": {
    employeeId: "emp-003",
    month: "2026-03",
    presentDays: 15,
    absentDays: 0,
    leaveDays: 0,
    averageHours: 8.6,
    days: buildMonthDays("2026-03"),
  },
};

export const payslips: Payslip[] = [
  {
    id: "pay-001",
    employeeId: "emp-003",
    month: "2026-02",
    payPeriod: "Feb 2026",
    grossPay: 145000,
    deductions: 18200,
    netPay: 126800,
    currency: "INR",
    status: "processed",
    components: [
      { label: "Basic", amount: 72000, type: "earning" },
      { label: "HRA", amount: 36000, type: "earning" },
      { label: "Special allowance", amount: 37000, type: "earning" },
      { label: "PF", amount: 8640, type: "deduction" },
      { label: "Professional tax", amount: 200, type: "deduction" },
      { label: "Income tax", amount: 9360, type: "deduction" },
    ],
  },
  {
    id: "pay-002",
    employeeId: "emp-003",
    month: "2026-01",
    payPeriod: "Jan 2026",
    grossPay: 145000,
    deductions: 17850,
    netPay: 127150,
    currency: "INR",
    status: "processed",
    components: [
      { label: "Basic", amount: 72000, type: "earning" },
      { label: "HRA", amount: 36000, type: "earning" },
      { label: "Special allowance", amount: 37000, type: "earning" },
      { label: "PF", amount: 8640, type: "deduction" },
      { label: "Professional tax", amount: 200, type: "deduction" },
      { label: "Income tax", amount: 9010, type: "deduction" },
    ],
  },
  {
    id: "pay-003",
    employeeId: "emp-002",
    month: "2026-02",
    payPeriod: "Feb 2026",
    grossPay: 210000,
    deductions: 31200,
    netPay: 178800,
    currency: "INR",
    status: "processed",
    components: [
      { label: "Basic", amount: 105000, type: "earning" },
      { label: "HRA", amount: 52500, type: "earning" },
      { label: "Special allowance", amount: 52500, type: "earning" },
      { label: "PF", amount: 12600, type: "deduction" },
      { label: "Professional tax", amount: 200, type: "deduction" },
      { label: "Income tax", amount: 18400, type: "deduction" },
    ],
  },
  {
    id: "pay-004",
    employeeId: "emp-001",
    month: "2026-02",
    payPeriod: "Feb 2026",
    grossPay: 280000,
    deductions: 48500,
    netPay: 231500,
    currency: "INR",
    status: "processed",
    components: [
      { label: "Basic", amount: 140000, type: "earning" },
      { label: "HRA", amount: 70000, type: "earning" },
      { label: "Special allowance", amount: 70000, type: "earning" },
      { label: "PF", amount: 16800, type: "deduction" },
      { label: "Professional tax", amount: 200, type: "deduction" },
      { label: "Income tax", amount: 31500, type: "deduction" },
    ],
  },
];

export function findEmployee(id: string) {
  return employees.find((employee) => employee.id === id) ?? null;
}

export function findAccountByEmail(email: string) {
  return demoAccounts.find(
    (account) => account.email.toLowerCase() === email.toLowerCase(),
  );
}

export function resolveLogin(email: string, password: string): AuthUser | null {
  if (!email.trim() || !password) return null;
  if (password !== DEMO_PASSWORD) return null;

  const known = findAccountByEmail(email);
  if (known) return known;

  // Any other email with the demo password gets a guest employee session.
  return {
    id: "user-guest",
    email: email.trim().toLowerCase(),
    name: email.split("@")[0] || "Guest User",
    role: "employee",
    employeeId: "emp-003",
  };
}