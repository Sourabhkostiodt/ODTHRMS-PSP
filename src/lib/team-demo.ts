/** My Team demo roster — month-aware attendance calendar. */

import { DEFAULT_COMPANY_ID } from "@/lib/companies";
import { asOfDate, asOfMonth, shiftMonth, shortMonthLabel } from "@/lib/clock";
import { employees, getAttendance } from "@/lib/data";
import { ODT_CALENDAR_ORDER, ODT_PEOPLE } from "@/lib/odt-people";
import type { AttendanceDay } from "@/lib/types";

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

export function teamMonth() {
  return asOfMonth();
}

/** Current month. Kept as a getter-style constant for the team page default. */
export const TEAM_MONTH = asOfMonth();
export const TEAM_MONTH_LABEL = shortMonthLabel();
export const TEAM_AS_OF = asOfDate();

/** Allow browsing from early 2024 through a year after the current month. */
export const TEAM_MONTH_MIN = "2024-01";
export function teamMonthMax() {
  return shiftMonth(asOfMonth(), 12);
}
export const TEAM_MONTH_MAX = shiftMonth(asOfMonth(), 12);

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
  const current = asOfMonth();
  const max = teamMonthMax();
  if (!input || !/^\d{4}-\d{2}$/.test(input)) return current;
  if (input < TEAM_MONTH_MIN) return TEAM_MONTH_MIN;
  if (input > max) return max;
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
  const today = asOfDate();
  if (key === today.slice(0, 7)) return today;
  const days = teamMonthDays(key);
  if (key < today.slice(0, 7)) return days[days.length - 1]!;
  return days[0]!;
}

function markFromDay(day: AttendanceDay | undefined): DayMark {
  if (!day) return "present";
  if (day.status === "weekend") return "weekend";
  if (day.status === "holiday") return "holiday";
  if (day.status === "leave") return "paid_leave";
  if (day.status === "absent") return "absent";
  if (day.status === "half_day") return "half_day";
  if (day.shift.toLowerCase().includes("work from home")) return "wfh";
  if (day.shift.toLowerCase().includes("on duty")) return "onduty";
  if (day.lateMinutes > 0) return "late";
  return "present";
}

function markFor(day: AttendanceDay | undefined): DayMark {
  return markFromDay(day);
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

  const roster = rosterFor(companyId);
  const peerPeople = roster.peers;
  const calendarOrder = roster.order;

  const rows = peerPeople.map((person) => {
    const summary = getAttendance(person.id, month);
    const byDate = new Map(summary.days.map((day) => [day.date, day]));
    const cells = days.map((date) => {
      const day = byDate.get(date);
      let mark = markFor(day);
      if (date === asOf && date === asOfDate() && mark === "present" && !day?.checkIn) {
        mark = "not_in_yet";
      }
      if (person.status === "on_leave" && date === asOf && mark === "present") mark = "paid_leave";
      return { date, mark };
    });

    const today = cells.find((cell) => cell.date === asOf)?.mark ?? "present";
    const badge = badgeForMark(today, person);
    const asOfDay = byDate.get(asOf);

    return {
      employee: person,
      cells,
      today,
      badge,
      checkIn: asOfDay?.checkIn ?? null,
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
    const count = rows.filter((row) => row.cells.find((cell) => cell.date === date)?.mark === "paid_leave").length;
    return { date, count };
  });

  const asOfRows = rows.map((row) => row.cells.find((cell) => cell.date === asOf)?.mark);

  return {
    month,
    monthLabel: teamMonthLabel(month),
    asOf,
    days,
    canPrev: month > TEAM_MONTH_MIN,
    canNext: month < teamMonthMax(),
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
