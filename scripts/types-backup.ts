export type UserRole = "admin" | "manager" | "employee";

export type Employee = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  location: string;
  joinDate: string;
  status: "active" | "on_leave" | "probation";
  managerId: string | null;
  avatarInitials: string;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  employeeId: string;
};

export type LeaveBalance = {
  type: string;
  entitled: number;
  used: number;
  remaining: number;
};

export type LeaveRequest = {
  id: string;
  employeeId: string;
  employeeName: string;
  type: "casual" | "sick" | "earned" | "unpaid";
  from: string;
  to: string;
  days: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
};

export type AttendanceDay = {
  date: string;
  status: "present" | "absent" | "half_day" | "weekend" | "holiday" | "leave";
  checkIn: string | null;
  checkOut: string | null;
  workHours: number | null;
};

export type AttendanceSummary = {
  employeeId: string;
  month: string;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  averageHours: number;
  days: AttendanceDay[];
};

export type Payslip = {
  id: string;
  employeeId: string;
  month: string;
  payPeriod: string;
  grossPay: number;
  deductions: number;
  netPay: number;
  currency: string;
  status: "processed" | "pending";
  components: { label: string; amount: number; type: "earning" | "deduction" }[];
};

export type ApiError = {
  error: {
    code: string;
    message: string;
  };
};
