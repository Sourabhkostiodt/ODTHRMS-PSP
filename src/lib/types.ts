import type { RoleId, SystemRoleId } from "@/lib/permissions/catalog";

/** Primary role id (highest-ranked among assigned roles). */
export type UserRole = SystemRoleId | RoleId;

export type { RoleId, SystemRoleId };

export type Compensation = {
  annualCtc: number;
  monthlyGross: number;
  basic: number;
  hra: number;
  specialAllowance: number;
  monthlyTds: number;
  monthlyPf: number;
  monthlyPt: number;
  monthlyEmployerPf: number;
  monthlyGratuity: number;
  monthlyNet: number;
};

export type EmployeeDocument = {
  id: string;
  name: string;
  category: string;
  updatedAt: string;
};

export type ProfileIdentityDoc = {
  id: string;
  category: "photo_id" | "address_proof" | "payroll";
  type: string;
  status: "verified" | "pending";
  numberMasked?: string;
  nameOnDoc?: string;
  dateOfBirth?: string;
  fatherName?: string;
};

export type ProfileExperience = {
  id: string;
  company: string;
  title: string;
  from: string;
  to: string | null;
};

export type ProfileEducation = {
  id: string;
  school: string;
  degree: string;
  field: string;
  year: string;
};

export type ProfileRelation = {
  id: string;
  name: string;
  relation: string;
  dateOfBirth?: string;
};

export type Employee = {
  id: string;
  employeeCode: string;
  /** Tenant / company this employee belongs to */
  companyId: string;
  firstName: string;
  middleName: string;
  lastName: string;
  displayName: string;
  email: string;
  personalEmail: string;
  phone: string;
  workPhone: string;
  residencePhone: string;
  department: string;
  designation: string;
  location: string;
  joinDate: string;
  status: "active" | "on_leave" | "probation" | "exited";
  managerId: string | null;
  avatarInitials: string;
  employmentType: "Full-time" | "Contract";
  workMode: "Office" | "Hybrid" | "Remote";
  grade: string;
  shift: string;
  costCenter: string;
  dateOfBirth: string;
  officialDateOfBirth: string;
  gender: string;
  bloodGroup: string;
  maritalStatus: string;
  marriageDate: string | null;
  nationality: string;
  physicallyHandicapped: boolean;
  address: string;
  permanentAddress: string;
  professionalSummary: string;
  experience: ProfileExperience[];
  education: ProfileEducation[];
  relations: ProfileRelation[];
  emergencyContact: { name: string; relation: string; phone: string };
  localEmergencyContact: { name: string; relation: string; phone: string };
  identityDocs: ProfileIdentityDoc[];
  pan: string;
  uan: string;
  aadhaarMasked: string;
  pfNumber: string;
  bank: { name: string; accountMasked: string; ifsc: string };
  compensation: Compensation;
  noticePeriodDays: number;
  probationEnd: string | null;
  documents: EmployeeDocument[];
};

export type EmployeeRecord = Omit<Employee, "compensation"> & {
  compensation: Compensation | null;
  canViewPrivate: boolean;
};

export type CompanyProfile = {
  legalName: string;
  address: string;
  cin: string;
  tan: string;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  /** Registered mobile for OTP login (E.164-ish display, e.g. +91 98765 43210). */
  phone: string;
  /** Highest-ranked assigned role (for badges / legacy checks). */
  role: UserRole;
  /** All assigned roles — effective access is the union of these. */
  roles: UserRole[];
  employeeId: string;
  /** Tenant / company portal this login belongs to */
  companyId: string;
};

export type LeaveBalance = {
  type: string;
  entitled: number;
  used: number;
  remaining: number;
};

export type LeaveType = "casual" | "sick" | "earned" | "unpaid" | "maternity" | "paternity" | "comp_off";

export type LeaveRequest = {
  id: string;
  employeeId: string;
  employeeName: string;
  type: LeaveType;
  from: string;
  to: string;
  days: number;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  submittedAt: string;
  decidedAt: string | null;
  approverId: string | null;
  approverName: string | null;
  approverComment: string | null;
};

export type AttendanceDay = {
  date: string;
  status: "present" | "absent" | "half_day" | "weekend" | "holiday" | "leave";
  checkIn: string | null;
  checkOut: string | null;
  workHours: number | null;
  shift: string;
  lateMinutes: number;
  note?: string;
};

export type AttendanceSummary = {
  employeeId: string;
  month: string;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  halfDays: number;
  lateDays: number;
  holidayDays: number;
  averageHours: number;
  shift: string;
  days: AttendanceDay[];
};

export type AttendanceRequest = {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  kind: "missing_punch" | "regularization" | "wfh" | "onduty" | "work_from_home" | "on_duty";
  note: string;
  requestedIn: string | null;
  requestedOut: string | null;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
  decidedAt: string | null;
  approverName: string | null;
  approverComment: string | null;
};

export type Holiday = {
  id: string;
  date: string;
  name: string;
  type: "national" | "regional" | "optional";
  location: string;
  /** Omitted on the shared calendar. Set when a company adds its own day. */
  companyId?: string;
};

export type PayslipComponent = {
  label: string;
  amount: number;
  type: "earning" | "deduction";
};

export type Payslip = {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  designation: string;
  department: string;
  location: string;
  pan: string;
  uan: string;
  pfNumber: string;
  month: string;
  payPeriod: string;
  paymentDate: string;
  workingDays: number;
  paidDays: number;
  lopDays: number;
  grossPay: number;
  deductions: number;
  netPay: number;
  currency: string;
  status: "processed" | "pending";
  components: PayslipComponent[];
  employerContributions: { label: string; amount: number }[];
  ytd: { gross: number; deductions: number; tax: number; pf: number; net: number };
  bankName: string;
  accountMasked: string;
  ifsc: string;
};

export type PayrollTotals = {
  month: string;
  payPeriod: string;
  employees: number;
  gross: number;
  deductions: number;
  net: number;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
  };
};
