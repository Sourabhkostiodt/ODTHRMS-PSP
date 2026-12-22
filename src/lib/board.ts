import { DEFAULT_COMPANY_ID } from "@/lib/companies";
import { DEMO_AS_OF } from "@/lib/data";

export type BoardNote = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  /** Tenant that owns the announcement. Older rows default to the first company. */
  companyId?: string;
};

const notes: BoardNote[] = [
  {
    id: "note-2",
    authorId: "emp-001",
    authorName: "Harsh Dubey",
    body: "Ugadi is a regional holiday tomorrow for Bengaluru, Hyderabad, and Pune.",
    createdAt: "2026-03-18T08:30:00.000Z",
    companyId: DEFAULT_COMPANY_ID,
  },
  {
    id: "note-1",
    authorId: "emp-001",
    authorName: "Harsh Dubey",
    body: "February payroll is closed. Payslips are ready under Payroll.",
    createdAt: "2026-03-16T09:00:00.000Z",
    companyId: DEFAULT_COMPANY_ID,
  },
];

export function snapshotNotes() {
  return notes.map((row) => ({ ...row }));
}

export function restoreNotes(rows: BoardNote[]) {
  notes.splice(0, notes.length, ...rows.map((row) => ({ ...row })));
}

/** Announcements are company-wide, never shared across tenants. */
export function listNotes(viewer: { companyId?: string }) {
  const companyId = viewer.companyId || DEFAULT_COMPANY_ID;
  return notes.filter((note) => (note.companyId || DEFAULT_COMPANY_ID) === companyId);
}

export function addNote(
  author: { employeeId: string; name: string; companyId?: string },
  body: string,
) {
  const text = body.trim().replace(/\s+/g, " ");
  if (text.length < 3) {
    throw new Error("Write a short announcement first.");
  }
  if (text.length > 280) {
    throw new Error("Keep the announcement under 280 characters.");
  }
  const note: BoardNote = {
    id: `note-${Date.now()}`,
    authorId: author.employeeId,
    authorName: author.name,
    body: text,
    createdAt: `${DEMO_AS_OF}T${new Date().toISOString().slice(11, 19)}.000Z`,
    companyId: author.companyId || DEFAULT_COMPANY_ID,
  };
  notes.unshift(note);
  return note;
}
