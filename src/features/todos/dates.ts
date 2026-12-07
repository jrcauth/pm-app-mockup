// Due dates as day offsets from "today" (Wed Dec 2 2026 in the sample data), and quick-add parsing.
import { WORK_ORDERS } from "@/mock/data";

const TODAY = new Date(2026, 11, 2);
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dateOf = (off: number) => new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + off);
const short = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Days to Sunday, the end of this week. */
const toSunday = (7 - TODAY.getDay()) % 7;
/** Next Monday. */
export const NEXT_MONDAY = toSunday + 1;

export type Bucket = "Overdue" | "Today" | "This week" | "Next week" | "Later" | "No date";
export const BUCKETS: Bucket[] = ["Overdue", "Today", "This week", "Next week", "Later", "No date"];

export function bucketOf(due?: number): Bucket {
  if (due === undefined) return "No date";
  if (due < 0) return "Overdue";
  if (due === 0) return "Today";
  if (due <= toSunday) return "This week";
  if (due <= toSunday + 7) return "Next week";
  return "Later";
}

export function dueLabel(due?: number) {
  if (due === undefined) return "";
  if (due === 0) return "Today";
  if (due === 1) return "Tomorrow";
  if (due > 1 && due <= toSunday) return WEEKDAY[dateOf(due).getDay()];
  return short(dateOf(due));
}

/** For <input type="date">. */
export const isoOf = (due: number) => {
  const d = dateOf(due);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const offsetOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - TODAY.getTime()) / 86400000);
};

/** Sort key: dated first by date, then undated. */
export const dueSort = (due?: number) => (due === undefined ? 9999 : due);

// ---------- Quick add: "Call Ridgeline E260412 fri" → text, WO, due ----------
const DAY_WORDS: Record<string, number> = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
};
const WO_IDS = new Map(WORK_ORDERS.map((w) => [w.wo.replace(/\s+/g, "").toUpperCase(), w.wo]));

export interface Parsed { text: string; wo?: string; due?: number }

export function parseQuickAdd(raw: string): Parsed {
  let text = ` ${raw} `;
  let wo: string | undefined;
  let due: number | undefined;

  const woMatch = text.match(/\s(EO?\d{6}(?:\s?R\d)?)(?=\s)/i);
  if (woMatch) {
    const id = WO_IDS.get(woMatch[1].replace(/\s+/g, "").toUpperCase());
    if (id) { wo = id; text = text.replace(woMatch[1], " "); }
  }

  const take = (re: RegExp, value: (m: RegExpMatchArray) => number) => {
    if (due !== undefined) return;
    const m = text.match(re);
    if (m) { due = value(m); text = text.replace(m[0], " "); }
  };
  // 12/9 → that date (next year if it has passed by more than a month)
  take(/\s(\d{1,2})\/(\d{1,2})(?=\s)/, (m) => {
    const off = offsetOf(`${TODAY.getFullYear()}-${m[1]}-${m[2]}`);
    return off < -31 ? offsetOf(`${TODAY.getFullYear() + 1}-${m[1]}-${m[2]}`) : off;
  });
  take(/\snext week(?=\s)/i, () => NEXT_MONDAY);
  take(/\stoday(?=\s)/i, () => 0);
  take(/\s(tomorrow|tmrw)(?=\s)/i, () => 1);
  take(/\s(sun|sunday|mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)(?=\s)/i, (m) => {
    const target = DAY_WORDS[m[1].toLowerCase()];
    return ((target - TODAY.getDay() + 7) % 7) || 7;
  });

  return { text: text.replace(/\s+/g, " ").trim(), wo, due };
}
