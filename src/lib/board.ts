import { DEMO_AS_OF } from "@/lib/data";

export type BoardNote = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
};

const notes: BoardNote[] = [
  {
    id: "note-2",
    authorId: "emp-001",
    authorName: "Harsh Dubey",
    body: "Ugadi is a regional holiday tomorrow for Bengaluru, Hyderabad, and Pune.",
    createdAt: "2026-03-18T08:30:00.000Z",
  },
  {
    id: "note-1",
    authorId: "emp-001",
    authorName: "Harsh Dubey",
    body: "February payroll is closed. Payslips are ready under Payroll.",
    createdAt: "2026-03-16T09:00:00.000Z",
  },
];

export function snapshotNotes() {
  return notes.map((row) => ({ ...row }));
}

export function restoreNotes(rows: BoardNote[]) {
  notes.splice(0, notes.length, ...rows.map((row) => ({ ...row })));
}

export function listNotes() {
  return notes;
}

export function addNote(author: { employeeId: string; name: string }, body: string) {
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
  };
  notes.unshift(note);
  return note;
}
