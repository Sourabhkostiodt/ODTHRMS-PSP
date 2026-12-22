/** My Team demo roster — month-aware attendance calendar. */

import { DEFAULT_COMPANY_ID } from "@/lib/companies";
import { employees, holidays } from "@/lib/data";
import { ODT_CALENDAR_ORDER, ODT_PEOPLE } from "@/lib/odt-people";

export type TeamDemoPerson = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarInitials: string;
  designation: string;
  department: string;
  location: string;
  workMode: "Office" | "Hybrid" | "Remote";
  status: "active" | "on_leave";
};

export type DayMark =
  | "present"
  | "weekend"
  | "holiday"
  | "paid_leave"
  | "unpaid_leave"
  | "wfh"
  | "onduty"
  | "absent"
  | "half_day"
  | "late"
  | "not_in_yet";

export type TodayBadge =
  | "leave"
  | "not_in_yet"
  | "late"
  | "on_time"
  | "wfh"
  | "onduty"
  | "absent"
  | "half_day"
  | "off";

export const TEAM_MONTH = "2024-11";
export const TEAM_MONTH_LABEL = "Nov 2024";
export const TEAM_AS_OF = "2024-11-19";

/** Allow browsing roughly a year around the demo month. */
export const TEAM_MONTH_MIN = "2024-01";
export const TEAM_MONTH_MAX = "2026-12";

/** Named leave / WFH overlays from the Nov 2024 screenshot calendar. */
const LEAVE_SPANS_NOV: Record<string, { from: number; to: number }> = {
  "emp-004": { from: 18, to: 22 }, // Dhaval
  "emp-012": { from: 11, to: 15 }, // Neha
};

const WFH_DAYS_NOV: Record<string, number[]> = {
  "emp-015": [4, 11, 25], // Preet
};

function initials(first: string, last: string) {
  const lastPart = last.split(" ").pop() ?? last;
  return `${first[0] ?? ""}${lastPart[0] ?? ""}`.toUpperCase();
}

/** Full peers list — same source as Employees. */
export const TEAM_PEERS: TeamDemoPerson[] = ODT_PEOPLE.map((person): TeamDemoPerson => ({
  id: person.id,
  firstName: person.first,
  lastName: person.last,
  email: person.email,
  avatarInitials: initials(person.first, person.last),
  designation: person.designation,
  department: person.department,
  location: person.location,
  workMode: person.workMode,
  status: person.status === "on_leave" ? "on_leave" : "active",
})).sort((a, b) => {
  const byFirst = a.firstName.localeCompare(b.firstName);
  return byFirst !== 0 ? byFirst : a.lastName.localeCompare(b.lastName);
});

/** Calendar row order from the screenshot (subset shown in the grid). */
export const TEAM_CALENDAR_ORDER = ODT_CALENDAR_ORDER;

export function normalizeTeamMonth(input?: string | null): string {
  if (!input || !/^\d{4}-\d{2}$/.test(input)) return TEAM_MONTH;
  if (input < TEAM_MONTH_MIN) return TEAM_MONTH_MIN;
  if (input > TEAM_MONTH_MAX) return TEAM_MONTH_MAX;
  return input;
}

export function shiftTeamMonth(month: string, delta: number): string {
  const [yearRaw, monthRaw] = normalizeTeamMonth(month).split("-").map(Number);
  const cursor = new Date(Date.UTC(yearRaw, monthRaw - 1 + delta, 1));
  const next = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
  return normalizeTeamMonth(next);
}

export function teamMonthLabel(month: string) {
  const [year, mon] = normalizeTeamMonth(month).split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(
    new Date(year, mon - 1, 1),
  );
}

export function teamMonthDays(month: string) {
  const key = normalizeTeamMonth(month);
  const [year, mon] = key.split("-").map(Number);
  const daysInMonth = new Date(year, mon, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    return `${key}-${String(day).padStart(2, "0")}`;
  });
}

function asOfForMonth(month: string) {
  const key = normalizeTeamMonth(month);
  if (key === TEAM_MONTH) return TEAM_AS_OF;
  const days = teamMonthDays(key);
  // Prefer mid-month weekday as the snapshot day when browsing other months.
  const mid = days[Math.min(14, days.length - 1)]!;
  const midDate = new Date(`${mid}T12:00:00`);
  if (midDate.getDay() !== 0 && midDate.getDay() !== 6) return mid;
  return days.find((date) => {
    const weekday = new Date(`${date}T12:00:00`).getDay();
    return weekday !== 0 && weekday !== 6;
  }) ?? days[days.length - 1]!;
}

function hashId(id: string) {
  let total = 0;
  for (let i = 0; i < id.length; i += 1) total += id.charCodeAt(i);
  return total;
}

function holidaySet(month: string) {
  const key = normalizeTeamMonth(month);
  return new Set(
    holidays.filter((item) => item.date.startsWith(key) && item.type !== "optional").map((item) => item.date),
  );
}

function leaveSpanFor(personId: string, month: string): { from: number; to: number } | null {
  if (month === TEAM_MONTH) return LEAVE_SPANS_NOV[personId] ?? null;
  const hash = hashId(`${personId}:${month}`);
  // ~1 in 8 people get a short leave block in browsed months.
  if (hash % 8 !== 0) return null;
  const from = 4 + (hash % 18);
  const to = Math.min(from + 2 + (hash % 3), 28);
  return { from, to };
}

function wfhDaysFor(personId: string, month: string): number[] {
  if (month === TEAM_MONTH) return WFH_DAYS_NOV[personId] ?? [];
  const hash = hashId(`wfh:${personId}:${month}`);
  if (hash % 5 !== 0) return [];
  return [3 + (hash % 8), 12 + (hash % 10), 20 + (hash % 7)].filter((day) => day <= 28);
}

function markFor(
  personId: string,
  date: string,
  month: string,
  holidaysInMonth: Set<string>,
): DayMark {
  const dayNum = Number(date.slice(8));
  const weekday = new Date(`${date}T12:00:00`).getDay();
  if (weekday === 0 || weekday === 6) return "weekend";
  if (holidaysInMonth.has(date)) return "holiday";

  const leave = leaveSpanFor(personId, month);
  if (leave && dayNum >= leave.from && dayNum <= leave.to) return "paid_leave";

  const wfh = wfhDaysFor(personId, month);
  if (wfh.includes(dayNum)) return "wfh";

  return "present";
}

export function badgeForMark(mark: DayMark, person: TeamDemoPerson): TodayBadge {
  if (mark === "paid_leave" || mark === "unpaid_leave" || person.status === "on_leave") return "leave";
  if (mark === "wfh") return "wfh";
  if (mark === "onduty") return "onduty";
  if (mark === "late") return "late";
  if (mark === "absent") return "absent";
  if (mark === "half_day") return "half_day";
  if (mark === "weekend" || mark === "holiday") return "off";
  if (mark === "not_in_yet") return "not_in_yet";
  return "on_time";
}

function toPeer(person: (typeof employees)[number]): TeamDemoPerson {
  return {
    id: person.id,
    firstName: person.firstName,
    lastName: person.lastName,
    email: person.email,
    avatarInitials: person.avatarInitials,
    designation: person.designation,
    department: person.department,
    location: person.location,
    workMode: person.workMode,
    status: person.status === "on_leave" ? "on_leave" : "active",
  };
}

/** Roster for one company. Orange Star keeps its curated demo roster; others come from their employees. */
function rosterFor(companyId: string): { peers: TeamDemoPerson[]; order: string[] } {
  if (companyId === DEFAULT_COMPANY_ID) {
    // Curated roster plus anyone added later (new users, org chart additions).
    const known = new Set(TEAM_PEERS.map((person) => person.id));
    const added = employees
      .filter((person) => (person.companyId || DEFAULT_COMPANY_ID) === companyId && !known.has(person.id))
      .map((person) => toPeer(person));
    return { peers: [...TEAM_PEERS, ...added], order: TEAM_CALENDAR_ORDER };
  }
  const peers = employees
    .filter((person) => (person.companyId || DEFAULT_COMPANY_ID) === companyId)
    .map((person) => toPeer(person))
    .sort((a, b) => a.firstName.localeCompare(b.firstName) || a.lastName.localeCompare(b.lastName));
  return { peers, order: peers.slice(0, 12).map((person) => person.id) };
}

export function buildTeamRows(monthInput?: string | null, companyId: string = DEFAULT_COMPANY_ID) {
  const month = normalizeTeamMonth(monthInput);
  const days = teamMonthDays(month);
  const asOf = asOfForMonth(month);
  const holidaysInMonth = holidaySet(month);
  const isDemoMonth = month === TEAM_MONTH;

  const roster = rosterFor(companyId);
  const peerPeople = roster.peers;
  const calendarOrder = roster.order;

  const rows = peerPeople.map((person) => {
    const cells = days.map((date) => {
      let mark = markFor(person.id, date, month, holidaysInMonth);
      if (date === asOf) {
        if (isDemoMonth && person.status === "on_leave") mark = "paid_leave";
        else if (isDemoMonth && person.status !== "on_leave" && mark === "present") mark = "not_in_yet";
        else if (!isDemoMonth && mark === "present") {
          // Snapshot day: most people on time, a few still not in.
          const hash = hashId(`${person.id}:asof:${asOf}`);
          mark = hash % 7 === 0 ? "not_in_yet" : hash % 11 === 0 ? "late" : "present";
        }
      }
      return { date, mark };
    });

    const today = cells.find((cell) => cell.date === asOf)?.mark ?? "present";
    const badge = badgeForMark(today, person);

    return {
      employee: person,
      cells,
      today,
      badge,
      checkIn: null as string | null,
      onCalendar: calendarOrder.includes(person.id),
    };
  });

  const calendarRows = calendarOrder.map(
    (id) => rows.find((row) => row.employee.id === id)!,
  ).filter(Boolean);

  const onLeaveToday = rows
    .filter((row) => row.badge === "leave")
    .map((row) => row.employee);
  const notInYet = rows
    .filter((row) => row.badge === "not_in_yet")
    .map((row) => row.employee);

  const leaveByDay = days.map((date) => {
    const dayNum = Number(date.slice(8));
    const count = rows.filter((row) => {
      const leave = leaveSpanFor(row.employee.id, month);
      return leave && dayNum >= leave.from && dayNum <= leave.to;
    }).length;
    return { date, count };
  });

  const asOfRows = rows.map((row) => row.cells.find((cell) => cell.date === asOf)?.mark);

  return {
    month,
    monthLabel: teamMonthLabel(month),
    asOf,
    days,
    canPrev: month > TEAM_MONTH_MIN,
    canNext: month < TEAM_MONTH_MAX,
    calendarRows,
    peerRows: rows,
    summary: {
      onLeaveToday,
      notInYet,
      onTime: asOfRows.filter((mark) => mark === "present").length,
      late: asOfRows.filter((mark) => mark === "late").length,
      wfhOrDuty: asOfRows.filter((mark) => mark === "wfh" || mark === "onduty").length,
      remoteClockIns: asOfRows.filter((mark) => mark === "wfh").length,
      peers: rows.length,
    },
    leaveByDay,
  };
}
