import { asOfDate } from "@/lib/clock";
import { employees, findEmployee } from "@/lib/data";
import { canAccessEmployee, tenantEmployees } from "@/lib/tenant";
import type { AuthUser } from "@/lib/types";

export type PraiseKind = "on_spot" | "high_five";

export type PraiseComment = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
};

export type Praise = {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  kind: PraiseKind;
  body: string;
  tag: string;
  department: string;
  scope: "organization" | "department";
  createdAt: string;
  likedBy: string[];
  comments: PraiseComment[];
};

let praiseSeq = 20;
let commentSeq = 40;

export function snapshotPraises() {
  return {
    praiseSeq,
    commentSeq,
    rows: praises.map((row) => structuredClone(row)),
  };
}

export function restorePraises(snapshot: {
  praiseSeq?: number;
  commentSeq?: number;
  rows?: typeof praises;
}) {
  if (typeof snapshot.praiseSeq === "number") praiseSeq = snapshot.praiseSeq;
  if (typeof snapshot.commentSeq === "number") commentSeq = snapshot.commentSeq;
  if (snapshot.rows) praises = snapshot.rows.map((row) => structuredClone(row));
}

function nameOf(id: string) {
  const person = findEmployee(id);
  return person ? `${person.firstName} ${person.lastName}` : "Someone";
}

export let praises: Praise[] = [
  {
    id: "praise-001",
    fromId: "emp-002",
    fromName: "Jeet Kumar Narekar",
    toId: "emp-003",
    toName: "Sourabh Kosti",
    kind: "on_spot",
    body: "Outstanding ownership on the reliability milestone — clear design notes, sharp attention to detail, and calm meeting conduct when things got tight.",
    tag: "Platform",
    department: "Engineering",
    scope: "organization",
    createdAt: "2026-01-18T10:00:00.000Z",
    likedBy: ["emp-001", "emp-007", "emp-010", "emp-002"],
    comments: [
      {
        id: "pc-001",
        authorId: "emp-001",
        authorName: "Harsh Dubey",
        body: "Well deserved — thank you for raising the bar.",
        createdAt: "2026-01-18T12:00:00.000Z",
      },
      {
        id: "pc-002",
        authorId: "emp-007",
        authorName: "Himanshi Joshi",
        body: "Learned a lot pairing with you on this.",
        createdAt: "2026-01-19T09:20:00.000Z",
      },
    ],
  },
  {
    id: "praise-002",
    fromId: "emp-001",
    fromName: "Harsh Dubey",
    toId: "emp-002",
    toName: "Jeet Kumar Narekar",
    kind: "high_five",
    body: "High five for keeping hiring momentum and coaching the team through a busy sprint — the 1:1s really show.",
    tag: "People",
    department: "Engineering",
    scope: "organization",
    createdAt: "2026-02-10T08:30:00.000Z",
    likedBy: ["emp-003", "emp-001"],
    comments: [],
  },
  {
    id: "praise-003",
    fromId: "emp-003",
    fromName: "Sourabh Kosti",
    toId: "emp-007",
    toName: "Himanshi Joshi",
    kind: "high_five",
    body: "Thanks for jumping on the frontend polish last week and shipping the fixes without drama.",
    tag: "Engineering",
    department: "Engineering",
    scope: "department",
    createdAt: "2026-03-05T14:15:00.000Z",
    likedBy: ["emp-002", "emp-003", "emp-010"],
    comments: [
      {
        id: "pc-003",
        authorId: "emp-002",
        authorName: "Jeet Kumar Narekar",
        body: "Great teamwork.",
        createdAt: "2026-03-05T16:00:00.000Z",
      },
    ],
  },
];

export function listPraises(
  viewer: AuthUser,
  scope: "organization" | "department",
  department?: string,
) {
  return praises
    .filter((item) => {
      // "Organization" means the viewer's own company, never other tenants.
      if (!canAccessEmployee(viewer, item.toId) && !canAccessEmployee(viewer, item.fromId)) return false;
      if (scope === "organization") return true;
      return item.department === department;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function praisePeers(viewer: AuthUser) {
  return tenantEmployees(viewer)
    .filter((person) => person.id !== viewer.employeeId)
    .map((person) => ({
      id: person.id,
      name: `${person.firstName} ${person.lastName}`,
      department: person.department,
      designation: person.designation,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createPraise(
  viewer: AuthUser,
  input: {
    toId: string;
    body: string;
    kind?: PraiseKind;
    tag?: string;
    scope?: "organization" | "department";
  },
) {
  const body = input.body.trim();
  if (body.length < 8) throw new Error("Write a bit more about why you’re praising them.");
  if (body.length > 500) throw new Error("Keep praise under 500 characters.");
  const to = findEmployee(input.toId);
  if (!to || !canAccessEmployee(viewer, to.id)) throw new Error("Choose someone to praise.");
  if (to.id === viewer.employeeId) throw new Error("Pick a teammate — not yourself.");

  const self = findEmployee(viewer.employeeId);
  praiseSeq += 1;
  const row: Praise = {
    id: `praise-${praiseSeq}`,
    fromId: viewer.employeeId,
    fromName: viewer.name,
    toId: to.id,
    toName: `${to.firstName} ${to.lastName}`,
    kind: input.kind === "on_spot" ? "on_spot" : "high_five",
    body,
    tag: input.tag?.trim() || self?.department || "Team",
    department: to.department,
    scope: input.scope === "department" ? "department" : "organization",
    createdAt: `${asOfDate()}T${new Date().toISOString().slice(11, 19)}.000Z`,
    likedBy: [],
    comments: [],
  };
  praises = [row, ...praises];
  return row;
}

export function togglePraiseLike(viewer: AuthUser, id: string) {
  const row = praises.find((item) => item.id === id);
  if (!row || !canAccessEmployee(viewer, row.toId)) throw new Error("Praise not found.");
  if (row.likedBy.includes(viewer.employeeId)) {
    row.likedBy = row.likedBy.filter((item) => item !== viewer.employeeId);
  } else {
    row.likedBy = [...row.likedBy, viewer.employeeId];
  }
  return row;
}

export function addPraiseComment(viewer: AuthUser, id: string, body: string) {
  const row = praises.find((item) => item.id === id);
  if (!row || !canAccessEmployee(viewer, row.toId)) throw new Error("Praise not found.");
  const text = body.trim();
  if (text.length < 2) throw new Error("Write a short comment.");
  commentSeq += 1;
  row.comments.push({
    id: `pc-${commentSeq}`,
    authorId: viewer.employeeId,
    authorName: viewer.name,
    body: text,
    createdAt: `${asOfDate()}T${new Date().toISOString().slice(11, 19)}.000Z`,
  });
  return row;
}

export function kindLabel(kind: PraiseKind) {
  return kind === "on_spot" ? "On-Spot Recognition" : "High Five";
}

export { nameOf };
