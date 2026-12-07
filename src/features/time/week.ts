// Week model shared by My time and Approvals. Time off and holidays sit on the day, not on each line.
import type { Holder } from "@/ui";
import { DAYS, type TimeGroup } from "@/mock/data";

export type Hours = number | "";
/** Time off types: the old tracker's; no Remote (D188). "Hol" is a company holiday, set by the super user. */
export const OFF_TYPES = ["Vacation", "Sick", "Personal", "Holiday", "Other"] as const;
export type OffType = (typeof OFF_TYPES)[number];
export type DayOff = "" | "Hol" | OffType;
/** Only a company holiday closes the day. Time off is hours beside the day's work (D203), so a half day still takes time. */
export const isDayOff = (o: DayOff) => o === "Hol";
export const FULL_DAY = 8;
export const offLabel = (o: DayOff) => (o === "Hol" ? "Holiday" : o);

export interface WeekLine {
  id: string;
  task: string;
  sub: string;
  hours: Hours[];
  oos?: boolean;
  /** One note per entry (cell), by day. */
  notes?: string[];
  /** General rows: General class, and an optional customer and site (C3). Training keeps its category in sub. */
  cls?: string;
  customer?: string;
  site?: string;
  /** Approvals: the line's note as shown to the approver. */
  note?: string;
  flagged?: boolean;
  sentBack?: boolean;
}
export interface WeekGroup { wo: string; title: string; status?: string; holder?: Holder; lines: WeekLine[] }
export interface Week { groups: WeekGroup[]; off: DayOff[]; offHours?: Hours[]; offNotes?: string[] }

let seq = 0;
export const newLineId = () => `ln${++seq}`;

export const isGeneral = (g: { wo: string }) => g.wo === "General";
/** Put a new group before General (General stays last). Mutates the array. */
export function insertGroup(groups: WeekGroup[], g: WeekGroup) {
  const gen = groups.findIndex(isGeneral);
  if (isGeneral(g) || gen < 0) groups.push(g); else groups.splice(gen, 0, g);
}

export const blankHours = (): Hours[] => DAYS.map(() => "");
export const noDaysOff = (): DayOff[] => DAYS.map(() => "");

/** Mock groups carry "PTO" / "Hol" in the hour slots; lift those onto the day. */
export function fromMock(groups: TimeGroup[]): Week {
  const off = noDaysOff();
  const out = groups.map((g) => ({
    wo: g.wo,
    title: g.title,
    status: g.status,
    holder: g.holder,
    lines: g.lines.map((l) => ({
      id: newLineId(),
      task: l.task,
      sub: l.sub,
      oos: l.oos,
      // A line-level note from the sample data goes on each entry that has hours.
      notes: l.notes ?? (l.note ? l.hours.map((h) => (typeof h === "number" && h ? l.note! : "")) : undefined),
      cls: l.cls,
      customer: l.customer,
      site: l.site,
      note: l.note,
      flagged: l.flagged,
      hours: l.hours.map((h, d): Hours => {
        if (h === "PTO" || h === "Hol") { off[d] = h === "PTO" ? "Vacation" : "Hol"; return ""; }
        return h;
      }),
    })),
  }));
  return { groups: out, off, offHours: off.map((o): Hours => (o && o !== "Hol" ? FULL_DAY : "")) };
}

export const num = (h: Hours) => (typeof h === "number" ? h : 0);
export const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);
/** Hours of time off on a day (0 on a company holiday: nobody enters those). */
export const offHrs = (w: Week, d: number) => (w.off[d] && w.off[d] !== "Hol" ? num(w.offHours?.[d] ?? "") || FULL_DAY : 0);
export const lineTotal = (l: WeekLine) => sum(l.hours.map(num));
export const groupTotal = (g: WeekGroup) => sum(g.lines.map(lineTotal));
export const dayTotals = (w: Week) => DAYS.map((_, d) => sum(w.groups.flatMap((g) => g.lines.map((l) => num(l.hours[d])))));

export function buckets(w: Week) {
  let wo = 0, oos = 0, general = 0;
  for (const g of w.groups) {
    for (const l of g.lines) {
      const t = lineTotal(l);
      if (isGeneral(g)) general += t;
      else { wo += t; if (l.oos) oos += t; }
    }
  }
  return { total: wo + general, wo, oos, general };
}


/** Totals print "0.5", cells print ".5" (as in the handoff). */
export const fmtTotal = (n: number) => String(n);

// ---------- Dates: today is Wed Dec 2 2026; week 0 starts Mon Nov 30 ----------
const MON = new Date(2026, 10, 30);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const md = (d: Date) => `${d.toLocaleString("en-US", { month: "short" })} ${d.getDate()}`;

export const weekStart = (offset: number) => addDays(MON, offset * 7);
export const weekRange = (offset: number) => `${md(weekStart(offset))} – ${md(addDays(weekStart(offset), 6))}`;
export const weekOf = (offset: number) => `Week of ${md(weekStart(offset))}`;
/** "Mon 30" … "Fri 4", then plain "Sat", "Sun". */
export const dayHeads = (offset: number) =>
  DAYS.map((d, i) => (i < 5 ? `${d} ${addDays(weekStart(offset), i).getDate()}` : d));
