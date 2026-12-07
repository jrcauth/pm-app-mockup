// Extra made-up sample data for the Home screens. Public repo: no real people, customers or hours.
// Values follow the handoff mock-up (template.html lines 42–144 and mock-script.js renderVals).
import type { Holder, TimesheetState } from "@/ui";
import { WHERE_JOBS_WAIT } from "@/mock/data";

export const TODAY_LABEL = "Wednesday, December 2";

// ---------- Engineer / time-only ----------
export interface WeekPace {
  range: string;
  sub: string;
  state: TimesheetState;
}
export const ENGINEER_WEEK: WeekPace = { range: "Nov 30 – Dec 6", sub: "Vacation Fri", state: "Draft" };
export const TIMEONLY_WEEK: WeekPace & { wo: number; general: number } = {
  range: "Nov 30 – Dec 6", sub: "No time off", state: "Draft", wo: 0, general: 24,
};

export const SENT_BACK = {
  title: "1 entry sent back",
  detail: "Tue Nov 24 · General · Existing Customer Support · 1.5 h — “Which customer? If Ridgeline, move to E260412.” — Beth J",
};

/** Jobs the engineer is on that someone else holds (includes the linked ambient job). */
export const WAITING_WOS = ["E260386", "E260413"];

/** Time-only: hours per day this week. "" = nothing yet (future day). Wed is today. */
export const TIMEONLY_DAYS: { day: string; hours: number | ""; today?: boolean; weekend?: boolean }[] = [
  { day: "Mon", hours: 10 },
  { day: "Tue", hours: 10 },
  { day: "Wed", hours: 4, today: true },
  { day: "Thu", hours: "" },
  { day: "Fri", hours: "" },
  { day: "Sat", hours: "", weekend: true },
  { day: "Sun", hours: "", weekend: true },
];

export const TIMEONLY_RECENT = [
  { date: "Wed 12/2", task: "Office Field Support", sub: "Monitor Fleet Support", cls: "32′", hours: 4 },
  { date: "Tue 12/1", task: "Office Field Support", sub: "Supporting Field Eng.", cls: "Permanent", hours: 10 },
  { date: "Mon 11/30", task: "Safety", sub: "Training", cls: "General", hours: 10 },
];

// ---------- Manager / super user ----------
export const ACTIVE_JOBS_LABEL = "18 active jobs";

export type ScheduleView = "unassigned" | "overdue" | "due" | "stuck" | "qc" | "customer";
export const MANAGER_TILES: { label: string; n: number; tone?: "danger" | Holder; cta: string; view: ScheduleView }[] = [
  { label: "Unassigned", n: 2, cta: "Assign", view: "unassigned" },
  { label: "Overdue", n: 1, tone: "danger", cta: "View", view: "overdue" },
  { label: "Due in 14 days", n: 9, cta: "View", view: "due" },
  { label: "Stuck > 14 d", n: 4, cta: "View", view: "stuck" },
  { label: "With QC", n: 2, tone: "QC", cta: "View", view: "qc" },
  { label: "With customer", n: 3, tone: "Customer", cta: "View", view: "customer" },
];

export const TIME_WAITING = "Week of Nov 23 · 5 submitted · 1 draft · 1 nothing logged";

export const DATA_HEALTH = {
  checked: "checked 6:00 am",
  rows: [
    { label: "Missing fields on active jobs", value: "4" },
    { label: "Possible duplicate customers", value: "2" },
    { label: "Milestones dated “unknown” this month", value: "3" },
    { label: "Most-skipped status · Waiting for Locations QC", value: "62%" },
  ],
};

// ---------- Leadership ----------
export type Period = "Month" | "Quarter" | "Year";
export interface ScoreTile { label: string; value: string; delta: string; good: boolean; def: string }

const DEFS = {
  delivered: "Jobs reaching Delivered",
  onTime: "Delivered on or before client due",
  cycle: "Request received → Delivered",
  billable: "In-scope WO hours ÷ all hours logged",
};

export const SCORE_BY_PERIOD: Record<Period, { compare: string; tiles: ScoreTile[] }> = {
  Month: {
    compare: "December to date vs November",
    tiles: [
      { label: "Delivered", value: "9", delta: "▲ 2 vs Nov", good: true, def: DEFS.delivered },
      { label: "On time", value: "81%", delta: "▲ 1 pt", good: true, def: DEFS.onTime },
      { label: "Median cycle time", value: "22 d", delta: "▼ 2 d (faster)", good: true, def: DEFS.cycle },
      { label: "Billable share", value: "63%", delta: "▲ 1 pt", good: true, def: DEFS.billable },
    ],
  },
  Quarter: {
    compare: "Q4 2026 to date vs Q3",
    tiles: [
      { label: "Delivered", value: "41", delta: "▲ 6 vs Q3", good: true, def: DEFS.delivered },
      { label: "On time", value: "83%", delta: "▲ 4 pts", good: true, def: DEFS.onTime },
      { label: "Median cycle time", value: "24 d", delta: "▼ 3 d (faster)", good: true, def: DEFS.cycle },
      { label: "Billable share", value: "61%", delta: "▼ 2 pts", good: false, def: DEFS.billable },
    ],
  },
  Year: {
    compare: "2026 to date vs 2025",
    tiles: [
      { label: "Delivered", value: "168", delta: "▲ 21 vs 2025", good: true, def: DEFS.delivered },
      { label: "On time", value: "79%", delta: "▲ 3 pts", good: true, def: DEFS.onTime },
      { label: "Median cycle time", value: "27 d", delta: "▼ 4 d (faster)", good: true, def: DEFS.cycle },
      { label: "Billable share", value: "60%", delta: "▼ 1 pt", good: false, def: DEFS.billable },
    ],
  },
};

/** Share of calendar days on active jobs, by holder. */
export const WAIT_SHARE = WHERE_JOBS_WAIT as { holder: Exclude<Holder, "None">; pct: number }[];

export const TEAM_TIME = "Operations · week of Nov 23 · 3 of 4 submitted";

// ---------- Billing ----------
export interface Invoice { no: string; date: string }
/** Invoice rows already recorded, by WO. Date sent + invoice # only; no amounts (D63). */
export const INVOICES: Record<string, Invoice[]> = {
  E260348: [{ no: "4471", date: "Nov 28" }],
  E260341: [{ no: "4466", date: "Nov 12" }],
  E260338: [{ no: "4459", date: "Nov 9" }],
  E260335: [{ no: "4448", date: "Nov 2" }, { no: "4453", date: "Nov 5" }],
  E260331: [{ no: "4440", date: "Oct 29" }],
};
export const NEXT_INVOICE_NO = 4472;
export const MEDIAN_DELIVERED_TO_INVOICED = "6 d";
