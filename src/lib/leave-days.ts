import { addDays } from "@/lib/clock";

type HolidayLike = { date: string; type: string };

function weekdayUtc(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Weekends and non-optional holidays do not consume leave. */
export function isLeaveWorkingDay(iso: string, holidays: HolidayLike[]) {
  const weekday = weekdayUtc(iso);
  if (weekday === 0 || weekday === 6) return false;
  return !holidays.some((holiday) => holiday.date === iso && holiday.type !== "optional");
}

export function countLeaveWorkingDays(from: string, to: string, holidays: HolidayLike[]) {
  if (!from || !to || to < from) return 0;
  let days = 0;
  let cursor = from;
  while (cursor <= to) {
    if (isLeaveWorkingDay(cursor, holidays)) days += 1;
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function nextLeaveWorkingDay(from: string, holidays: HolidayLike[]) {
  let cursor = from;
  for (let i = 0; i < 45; i += 1) {
    if (isLeaveWorkingDay(cursor, holidays)) return cursor;
    cursor = addDays(cursor, 1);
  }
  return from;
}
