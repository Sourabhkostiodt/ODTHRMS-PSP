import { isAdminRole } from "@/lib/roles";
import { canAccessEmployee, tenantEmployees } from "@/lib/tenant";
import { asOfDate } from "@/lib/clock";
import { employees, findEmployee } from "@/lib/data";
import type { AuthUser } from "@/lib/types";

export type DocumentStatus = "pending" | "approved" | "rejected";
export type DocumentCategory =
  | "Identity"
  | "Employment"
  | "Payroll"
  | "Tax"
  | "Education"
  | "Other";

export type DocumentPreview = {
  heading: string;
  subtitle: string;
  sections: { label: string; value: string }[];
  body: string[];
  footer: string;
};

export type ManagedDocument = {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileSizeKb: number;
  status: DocumentStatus;
  uploadedById: string;
  uploadedByName: string;
  uploadedByRole: string;
  uploadedAt: string;
  reviewedById: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  preview: DocumentPreview;
};

const CATEGORIES: DocumentCategory[] = [
  "Identity",
  "Employment",
  "Payroll",
  "Tax",
  "Education",
  "Other",
];

let docSeq = 200;

function personMeta(employeeId: string) {
  const person = findEmployee(employeeId);
  return {
    employeeId,
    employeeName: person ? `${person.firstName} ${person.lastName}` : "Unknown",
    employeeCode: person?.employeeCode ?? "—",
    department: person?.department ?? "—",
  };
}

function buildPreview(input: {
  title: string;
  category: DocumentCategory;
  employeeName: string;
  employeeCode: string;
  department: string;
  fileName: string;
  uploadedAt: string;
  status: DocumentStatus;
}): DocumentPreview {
  const baseSections = [
    { label: "Employee", value: input.employeeName },
    { label: "Employee code", value: input.employeeCode },
    { label: "Department", value: input.department },
    { label: "Category", value: input.category },
    { label: "File", value: input.fileName },
    { label: "Uploaded on", value: input.uploadedAt },
    { label: "Status", value: input.status },
  ];

  if (input.category === "Identity") {
    return {
      heading: input.title,
      subtitle: "Dummy identity document · Orange Star HRMS demo",
      sections: [
        ...baseSections,
        { label: "ID number (masked)", value: "XXXX XXXX 4412" },
        { label: "Issued by", value: "UIDAI / Income Tax Dept (demo)" },
      ],
      body: [
        "This is a demo scan preview for HR review.",
        "Photograph / scan quality: clear",
        "Name on document matches employee master data.",
        "Do not use these values outside the Orange Star demo workspace.",
      ],
      footer: "Confidential · For HR verification only",
    };
  }

  if (input.category === "Employment") {
    return {
      heading: input.title,
      subtitle: "Employment record · Orange Star Technologies Pvt. Ltd.",
      sections: [
        ...baseSections,
        { label: "Employer", value: "Orange Star Technologies Pvt. Ltd." },
        { label: "Location", value: "Bengaluru / Hyderabad (demo)" },
      ],
      body: [
        `This letter confirms employment terms for ${input.employeeName}.`,
        "Role, compensation, and notice period follow company policy.",
        "Signed digitally for demo purposes — not a legal instrument.",
      ],
      footer: "HR Operations · OrangeHRM demo",
    };
  }

  if (input.category === "Payroll") {
    return {
      heading: input.title,
      subtitle: "Payroll / bank document preview",
      sections: [
        ...baseSections,
        { label: "Bank", value: "HDFC Bank (demo)" },
        { label: "Account (masked)", value: "XXXX XX2194" },
        { label: "IFSC", value: "HDFC0000123" },
      ],
      body: [
        "Cancelled cheque / mandate preview for salary credit verification.",
        "Account holder name matches employee record in the demo file.",
      ],
      footer: "Payroll desk · Demo vault",
    };
  }

  if (input.category === "Tax") {
    return {
      heading: input.title,
      subtitle: "Tax document preview · FY 2024-25",
      sections: [
        ...baseSections,
        { label: "Assessment year", value: "2025-26" },
        { label: "TAN", value: "BLRN08421F" },
      ],
      body: [
        "Form 16 / tax statement dummy content for HR and employee viewing.",
        "Figures are illustrative and not filed with any authority.",
      ],
      footer: "Finance · Tax demo archive",
    };
  }

  if (input.category === "Education") {
    return {
      heading: input.title,
      subtitle: "Education certificate preview",
      sections: [
        ...baseSections,
        { label: "Institution", value: "Demo Institute of Technology" },
        { label: "Year of passing", value: "2018" },
        { label: "Grade", value: "First Class (demo)" },
      ],
      body: [
        "This certificate preview is uploaded by the employee for HR verification.",
        "Seal and signature marks are simulated for the OrangeHRM demo.",
      ],
      footer: "Talent · Background verification demo",
    };
  }

  return {
    heading: input.title,
    subtitle: "General document preview",
    sections: baseSections,
    body: [
      "Dummy document content for in-app viewing.",
      "HR admins can open any employee upload from the Documents vault.",
    ],
    footer: "OrangeHRM · Demo file",
  };
}

function makeDoc(input: {
  id: string;
  employeeId: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileSizeKb: number;
  status: DocumentStatus;
  uploadedById: string;
  uploadedByName: string;
  uploadedByRole: string;
  uploadedAt: string;
  reviewedById?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string;
}): ManagedDocument {
  const meta = personMeta(input.employeeId);
  return {
    id: input.id,
    ...meta,
    title: input.title,
    category: input.category,
    fileName: input.fileName,
    fileSizeKb: input.fileSizeKb,
    status: input.status,
    uploadedById: input.uploadedById,
    uploadedByName: input.uploadedByName,
    uploadedByRole: input.uploadedByRole,
    uploadedAt: input.uploadedAt,
    reviewedById: input.reviewedById ?? null,
    reviewedByName: input.reviewedByName ?? null,
    reviewedAt: input.reviewedAt ?? null,
    reviewNote: input.reviewNote ?? "",
    preview: buildPreview({
      title: input.title,
      category: input.category,
      employeeName: meta.employeeName,
      employeeCode: meta.employeeCode,
      department: meta.department,
      fileName: input.fileName,
      uploadedAt: input.uploadedAt,
      status: input.status,
    }),
  };
}

function seedFromEmployees(): ManagedDocument[] {
  const rows: ManagedDocument[] = [];
  for (const employee of employees) {
    for (const doc of employee.documents) {
      const category = (CATEGORIES.includes(doc.category as DocumentCategory)
        ? doc.category
        : "Other") as DocumentCategory;
      rows.push(
        makeDoc({
          id: `md-${doc.id}`,
          employeeId: employee.id,
          title: doc.name,
          category,
          fileName: `${doc.name.replace(/\s+/g, "_").toLowerCase()}.pdf`,
          fileSizeKb: 180 + ((employee.id.charCodeAt(4) || 1) % 40) * 7,
          status: "approved",
          uploadedById: employee.id,
          uploadedByName: `${employee.firstName} ${employee.lastName}`,
          uploadedByRole: "employee",
          uploadedAt: doc.updatedAt,
          reviewedById: "emp-001",
          reviewedByName: "Harsh Dubey",
          reviewedAt: doc.updatedAt,
          reviewNote: "Verified by HR",
        }),
      );
    }
  }

  // Extra employee uploads (pending + approved) so HR has clear review/view work
  const extras: ManagedDocument[] = [
    makeDoc({
      id: "md-pending-001",
      employeeId: "emp-003",
      title: "Aadhaar card copy",
      category: "Identity",
      fileName: "aadhaar_priya_nair.pdf",
      fileSizeKb: 420,
      status: "pending",
      uploadedById: "emp-003",
      uploadedByName: "Sourabh Kosti",
      uploadedByRole: "employee",
      uploadedAt: "2026-03-16",
    }),
    makeDoc({
      id: "md-pending-002",
      employeeId: "emp-007",
      title: "Degree certificate",
      category: "Education",
      fileName: "btech_certificate_kabir.pdf",
      fileSizeKb: 980,
      status: "pending",
      uploadedById: "emp-007",
      uploadedByName: "Himanshi Joshi",
      uploadedByRole: "employee",
      uploadedAt: "2026-03-17",
    }),
    makeDoc({
      id: "md-pending-003",
      employeeId: "emp-002",
      title: "Updated bank mandate",
      category: "Payroll",
      fileName: "bank_mandate_rahul.pdf",
      fileSizeKb: 210,
      status: "pending",
      uploadedById: "emp-002",
      uploadedByName: "Jeet Kumar Narekar",
      uploadedByRole: "manager",
      uploadedAt: "2026-03-15",
    }),
    makeDoc({
      id: "md-demo-004",
      employeeId: "emp-003",
      title: "Passport first page",
      category: "Identity",
      fileName: "passport_priya_nair.pdf",
      fileSizeKb: 640,
      status: "approved",
      uploadedById: "emp-003",
      uploadedByName: "Sourabh Kosti",
      uploadedByRole: "employee",
      uploadedAt: "2026-03-10",
      reviewedById: "emp-001",
      reviewedByName: "Harsh Dubey",
      reviewedAt: "2026-03-11",
      reviewNote: "Approved — clear scan",
    }),
    makeDoc({
      id: "md-demo-005",
      employeeId: "emp-004",
      title: "Relieving letter · previous employer",
      category: "Employment",
      fileName: "relieving_dev_kapoor.pdf",
      fileSizeKb: 310,
      status: "approved",
      uploadedById: "emp-004",
      uploadedByName: "Dhaval Jain",
      uploadedByRole: "employee",
      uploadedAt: "2026-02-28",
      reviewedById: "emp-001",
      reviewedByName: "Harsh Dubey",
      reviewedAt: "2026-03-01",
      reviewNote: "Verified by HR",
    }),
    makeDoc({
      id: "md-demo-006",
      employeeId: "emp-006",
      title: "Address proof · utility bill",
      category: "Identity",
      fileName: "utility_bill_arjun.pdf",
      fileSizeKb: 275,
      status: "pending",
      uploadedById: "emp-006",
      uploadedByName: "Aman Soni",
      uploadedByRole: "employee",
      uploadedAt: "2026-03-18",
    }),
    makeDoc({
      id: "md-demo-007",
      employeeId: "emp-005",
      title: "PF UAN statement",
      category: "Payroll",
      fileName: "pf_statement_meera.pdf",
      fileSizeKb: 190,
      status: "approved",
      uploadedById: "emp-005",
      uploadedByName: "Shikha Somani",
      uploadedByRole: "employee",
      uploadedAt: "2026-03-08",
      reviewedById: "emp-001",
      reviewedByName: "Harsh Dubey",
      reviewedAt: "2026-03-09",
      reviewNote: "On file",
    }),
  ];

  return [...extras, ...rows];
}

export let managedDocuments: ManagedDocument[] = seedFromEmployees();

export function snapshotDocuments() {
  return { docSeq, rows: managedDocuments.map((row) => ({ ...row })) };
}

export function restoreDocuments(snapshot: { docSeq?: number; rows?: ManagedDocument[] }) {
  if (typeof snapshot.docSeq === "number") docSeq = snapshot.docSeq;
  if (snapshot.rows) managedDocuments = snapshot.rows.map((row) => ({ ...row }));
}

export const documentCategories = CATEGORIES;

export function listDocumentsFor(viewer: AuthUser) {
  if (isAdminRole(viewer.role)) {
    return managedDocuments
      .filter((doc) => canAccessEmployee(viewer, doc.employeeId))
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }
  return managedDocuments
    .filter((doc) => doc.employeeId === viewer.employeeId)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export function getDocumentFor(viewer: AuthUser, id: string) {
  const row = managedDocuments.find((doc) => doc.id === id);
  if (!row) return null;
  if (!isAdminRole(viewer.role) && row.employeeId !== viewer.employeeId) return null;
  if (!canAccessEmployee(viewer, row.employeeId)) return null;
  return row;
}

export function documentStats(rows: ManagedDocument[]) {
  return {
    total: rows.length,
    pending: rows.filter((doc) => doc.status === "pending").length,
    approved: rows.filter((doc) => doc.status === "approved").length,
    rejected: rows.filter((doc) => doc.status === "rejected").length,
    employees: new Set(rows.map((doc) => doc.employeeId)).size,
  };
}

export function summarizeDocument(doc: ManagedDocument) {
  const { preview: _preview, ...rest } = doc;
  return rest;
}

export function uploadDocument(
  viewer: AuthUser,
  input: {
    title: string;
    category?: DocumentCategory;
    fileName?: string;
    fileSizeKb?: number;
    employeeId?: string;
  },
) {
  const title = input.title.trim();
  if (!title) throw new Error("Document title is required.");

  let employeeId = viewer.employeeId;
  if (isAdminRole(viewer.role) && input.employeeId) {
    employeeId = input.employeeId;
  }

  const person = findEmployee(employeeId);
  if (!person || !canAccessEmployee(viewer, employeeId)) throw new Error("Employee not found.");

  const category = input.category && CATEGORIES.includes(input.category) ? input.category : "Other";
  const fileName =
    input.fileName?.trim() ||
    `${title.replace(/\s+/g, "_").toLowerCase()}.pdf`;
  const status: DocumentStatus = isAdminRole(viewer.role) ? "approved" : "pending";

  docSeq += 1;
  const row = makeDoc({
    id: `md-up-${docSeq}`,
    employeeId,
    title,
    category,
    fileName,
    fileSizeKb: Math.max(40, Math.round(input.fileSizeKb || 256)),
    status,
    uploadedById: viewer.employeeId,
    uploadedByName: viewer.name,
    uploadedByRole: viewer.role,
    uploadedAt: asOfDate(),
    reviewedById: isAdminRole(viewer.role) ? viewer.employeeId : null,
    reviewedByName: isAdminRole(viewer.role) ? viewer.name : null,
    reviewedAt: isAdminRole(viewer.role) ? asOfDate() : null,
    reviewNote: isAdminRole(viewer.role) ? "Uploaded by HR" : "",
  });

  managedDocuments = [row, ...managedDocuments];
  return row;
}

export function reviewDocument(
  viewer: AuthUser,
  input: { id: string; status: "approved" | "rejected"; note?: string },
) {
  if (!isAdminRole(viewer.role)) throw new Error("Only HR can review documents.");
  const row = managedDocuments.find((doc) => doc.id === input.id);
  if (!row || !canAccessEmployee(viewer, row.employeeId)) throw new Error("Document not found.");
  row.status = input.status;
  row.reviewedById = viewer.employeeId;
  row.reviewedByName = viewer.name;
  row.reviewedAt = asOfDate();
  row.reviewNote =
    input.note?.trim() ||
    (input.status === "approved" ? "Approved by HR" : "Needs a clearer scan");
  row.preview = buildPreview({
    title: row.title,
    category: row.category,
    employeeName: row.employeeName,
    employeeCode: row.employeeCode,
    department: row.department,
    fileName: row.fileName,
    uploadedAt: row.uploadedAt,
    status: row.status,
  });
  return row;
}

export function deleteDocument(viewer: AuthUser, id: string) {
  const row = managedDocuments.find((doc) => doc.id === id);
  if (!row || !canAccessEmployee(viewer, row.employeeId)) throw new Error("Document not found.");
  if (!isAdminRole(viewer.role) && row.employeeId !== viewer.employeeId) {
    throw new Error("You can only remove your own documents.");
  }
  if (!isAdminRole(viewer.role) && row.status === "approved") {
    throw new Error("Approved documents can only be removed by HR.");
  }
  managedDocuments = managedDocuments.filter((doc) => doc.id !== id);
  return row;
}

export function employeeOptionsForUpload(viewer: AuthUser) {
  return tenantEmployees(viewer)
    .map((person) => ({
      id: person.id,
      name: `${person.firstName} ${person.lastName}`,
      department: person.department,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
