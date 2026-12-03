// The Schedule's views (N56/N57): each view holds its filters, grouping, layout, sort and columns.
// Built-in views ship with the app; anyone can save their own (personal, or shared with the team).
import type { WorkOrder } from "@/mock/data";
import type { RankedWO } from "@/features/work-order/store";
import { ENGINEERS, personName } from "@/features/work-order/data";
import { STAGE_LABELS } from "@/ui";

export type GroupKey = "none" | "engineer" | "waiting" | "customer" | "type" | "stage";
export type SortKey = "priority" | "due" | "days";
export type Scope = "active" | "mine" | "delivered" | "all";
export type Layout = "rows" | "columns";
export type QuickKey = "overdue" | "due14" | "stuck" | "missing" | "unassigned";
export type ColKey = "type" | "eng" | "qc" | "stage" | "days" | "due" | "next" | "note" | "hours";

export interface ViewState {
  scope: Scope;
  group: GroupKey;
  layout: Layout;
  sort: SortKey;
  cols: ColKey[];
  eng: string[];
  type: string[];
  customer: string[];
  quick: QuickKey[];
}

export interface ViewDef { key: string; label: string; state: ViewState; custom?: boolean; shared?: boolean; hint: string }

export const ALL_COLS: { key: ColKey; label: string }[] = [
  { key: "type", label: "Type" }, { key: "eng", label: "Engineer" }, { key: "qc", label: "QC" }, { key: "stage", label: "Stage" },
  { key: "days", label: "Days in status" }, { key: "due", label: "Client due" }, { key: "next", label: "Next step" },
  { key: "note", label: "Latest note" }, { key: "hours", label: "Hours logged" },
];
// QC reviewer is off the main rows (who has the ball shows in the status colour); it is on in the views about QC.
const DEFAULT_COLS: ColKey[] = ["type", "eng", "stage", "days", "due", "next", "note"];
const WITH_QC: ColKey[] = ["type", "eng", "qc", "stage", "days", "due", "next", "note"];

const base: ViewState = { scope: "active", group: "none", layout: "rows", sort: "priority", cols: DEFAULT_COLS, eng: [], type: [], customer: [], quick: [] };
const v = (s: Partial<ViewState>): ViewState => ({ ...base, ...s });

export const SCHEDULE_VIEWS: ViewDef[] = [
  { key: "call", label: "Morning call", state: v({}), hint: "Every active job, top priority first. The Eng Sched." },
  { key: "engineer", label: "By engineer", state: v({ group: "engineer" }), hint: "What's on each engineer's plate, in priority order." },
  { key: "plates", label: "Plates", state: v({ group: "engineer", layout: "columns" }), hint: "One column per engineer. Drag a card to reassign it." },
  { key: "waiting", label: "Waiting on", state: v({ group: "waiting", cols: WITH_QC }), hint: "Queued for the engineer or for QC, in QC review, or waiting on the customer." },
  { key: "mine", label: "My queue", state: v({ scope: "mine", cols: WITH_QC }), hint: "Jobs where you're the engineer or QC." },
  { key: "due", label: "Due soon", state: v({ quick: ["due14"], sort: "due" }), hint: "Overdue or due in the next 14 days, soonest first." },
  { key: "stuck", label: "Stuck", state: v({ quick: ["stuck"], sort: "days" }), hint: "More than 14 days in the same status, longest first." },
];
/** Old links (Home tiles) still land somewhere sensible. */
export const VIEW_ALIASES: Record<string, string> = { unassigned: "waiting", qc: "waiting", customer: "waiting" };

export const REGISTER_VIEWS: ViewDef[] = [
  { key: "all", label: "All WOs", state: v({ scope: "all" }), hint: "Every work order: active by priority, then delivered." },
  { key: "active", label: "Active", state: v({}), hint: "Every job not yet delivered." },
  { key: "unassigned", label: "Unassigned", state: v({ quick: ["unassigned"] }), hint: "No engineer yet." },
  { key: "billing", label: "Billing queue", state: v({ scope: "delivered", sort: "days", cols: ["type", "eng", "days", "note", "hours"] }), hint: "Delivered, longest since delivery first." },
];

export const QUICK: { key: QuickKey; label: string; test: (w: WorkOrder) => boolean }[] = [
  { key: "overdue", label: "Overdue", test: (w) => w.dueLate },
  { key: "due14", label: "Due in 14 days", test: (w) => w.dueLate || dueKey(w.due) <= dueKey("Dec 16") },
  { key: "stuck", label: "Over 14 days in status", test: (w) => w.days > 14 },
  { key: "missing", label: "Missing info", test: (w) => w.flag === "missing" },
  { key: "unassigned", label: "Unassigned", test: (w) => !w.eng },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Sortable number for a display date like "Dec 9" (sample data runs Nov 2026 – Jan 2027). "—" sorts last. */
export function dueKey(due: string) {
  const [m, d] = due.split(" ");
  const mi = MONTHS.indexOf(m);
  if (mi < 0) return 9999;
  return (mi < 6 ? 12 + mi : mi) * 32 + Number(d);
}

// ---------- Grouping ----------
export interface Group { key: string; label: string; rows: RankedWO[]; kind: GroupKey; initials?: string }

/** Hours logged this week per engineer (sample), for the load bar on By engineer. */
export const WEEK_HOURS: Record<string, number> = { MK: 25.5, DP: 24, SL: 30, AR: 12, TW: 18 };

export type StatusKind = "Queue" | "Work" | "Review" | "Customer" | "Field" | "Done";
/** A status's kind, as in the status tables in 03 (Queue = handed off, waiting to be picked up). */
export function statusKind(status: string): StatusKind {
  if (status === "Closed" || status === "Cancelled") return "Done";
  if (status === "Scheduled" || status === "Deployed") return "Field";
  if (status.startsWith("Waiting on")) return "Customer";
  if (/^In .*QC$/.test(status)) return "Review";
  if (status === "Request Received" || status === "Delivered" || status.startsWith("Ready for") || status.startsWith("Waiting for")) return "Queue";
  return "Work";
}

export function groupRows(rows: RankedWO[], group: GroupKey): Group[] {
  if (group === "none") return [{ key: "all", label: "", rows, kind: "none" }];
  if (group === "engineer") {
    const out: Group[] = [];
    const un = rows.filter((w) => !w.eng);
    if (un.length) out.push({ key: "", label: "Unassigned", rows: un, kind: "engineer" });
    for (const p of ENGINEERS) out.push({ key: p.initials, label: p.name, initials: p.initials, rows: rows.filter((w) => w.eng === p.initials), kind: "engineer" });
    const other = rows.filter((w) => w.eng && !ENGINEERS.some((p) => p.initials === w.eng));
    for (const ini of [...new Set(other.map((w) => w.eng))]) out.push({ key: ini, label: personName(ini), initials: ini, rows: other.filter((w) => w.eng === ini), kind: "engineer" });
    return out;
  }
  if (group === "waiting") {
    const longest = (a: RankedWO, b: RankedWO) => b.days - a.days;
    // By the status kind in 03. Field and Billing are left out on purpose (D170).
    const live = rows.filter((w) => w.flag !== "hold");
    const kind = (w: RankedWO) => statusKind(w.status);
    return [
      { key: "ready", label: "Queue · ready for the engineer", rows: live.filter((w) => kind(w) === "Queue" && w.holder !== "QC"), kind: "waiting" },
      { key: "qcqueue", label: "Queue · waiting for QC", rows: live.filter((w) => kind(w) === "Queue" && w.holder === "QC").sort(longest), kind: "waiting" },
      { key: "review", label: "In QC review", rows: live.filter((w) => kind(w) === "Review").sort(longest), kind: "waiting" },
      { key: "customer", label: "Waiting on the customer", rows: live.filter((w) => kind(w) === "Customer").sort(longest), kind: "waiting" },
    ];
  }
  const keyOf = (w: RankedWO) =>
    group === "customer" ? w.customer : group === "type" ? w.type : STAGE_LABELS[Math.max(0, w.stages.indexOf("current"))];
  const order = group === "stage" ? [...STAGE_LABELS] : [...new Set(rows.map(keyOf))].sort();
  return order.map((k) => ({ key: k, label: k, rows: rows.filter((w) => keyOf(w) === k), kind: group })).filter((g) => g.rows.length);
}

// ---------- Saved views (localStorage in the mock-up; per person or shared in the app, N69) ----------
const STORE = "schedule-views-v1";
export function loadCustom(register: boolean): ViewDef[] {
  try {
    return (JSON.parse(localStorage.getItem(STORE) ?? "[]") as (ViewDef & { register?: boolean })[]).filter((x) => !!x.register === register);
  } catch { return []; }
}
export function saveCustom(register: boolean, list: ViewDef[]) {
  let all: (ViewDef & { register?: boolean })[] = [];
  try { all = JSON.parse(localStorage.getItem(STORE) ?? "[]"); } catch { /* start fresh */ }
  const others = all.filter((x) => !!x.register !== register);
  localStorage.setItem(STORE, JSON.stringify([...others, ...list.map((x) => ({ ...x, register }))]));
}
