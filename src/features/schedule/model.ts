// The Schedule's views (N56/N57): each view holds its filters, grouping, sort and columns.
// 2026-12-04 review: compact only (no density setting), Plates cut, Waiting on replaced by grouping by status;
// Due soon and Stuck are filters, not views.
// Built-in views ship with the app; anyone can save their own (personal, or shared with the team).
import type { WorkOrder } from "@/mock/data";
import type { RankedWO } from "@/features/work-order/store";
import { ENGINEERS, personName } from "@/features/work-order/data";
import { STAGE_LABELS, type Holder } from "@/ui";

export type GroupKey = "none" | "engineer" | "status" | "customer" | "type" | "stage";
/** "priority" (the dragged order), or a column and a direction: "due:asc", "days:desc" … (click a heading to sort). */
export type SortKey = "priority" | `${ColKey | "wo"}:${"asc" | "desc"}`;
export type Scope = "active" | "mine" | "delivered" | "closed" | "all";
export type QuickKey = "overdue" | "due14" | "stuck" | "missing" | "unassigned";
export type ColKey =
  | "type" | "cs" | "eng" | "qc" | "stage" | "status" | "days" | "due" | "next" | "note" | "hours"
  | "customer" | "site" | "delivered" | "invoice" | "invoiceDate" | "billingComment"
  | "industry" | "phase" | "contact" | "scope" | "created" | "monitors" | "plannedDeploy" | "studyLength" | "actualDeploy" | "actualPickup" | "daysDeployed";

export interface ViewState {
  scope: Scope;
  group: GroupKey;
  sort: SortKey;
  cols: ColKey[];
  eng: string[];
  type: string[];
  customer: string[];
  status: Bucket[];
  quick: QuickKey[];
}

export interface ViewDef { key: string; label: string; state: ViewState; custom?: boolean; shared?: boolean; hint: string }

/** Every column the list can show (N75), grouped for the Columns menu. # and WO are always first; Customer — site and Status can move but not be hidden. */
export const ALL_COLS: { key: ColKey; label: string; group: "Job" | "People and dates" | "Field work" | "Progress" | "Billing"; locked?: boolean }[] = [
  { key: "type", label: "Type", group: "Job" }, { key: "cs", label: "Customer — site", group: "Job", locked: true },
  { key: "customer", label: "Customer", group: "Job" }, { key: "site", label: "Site", group: "Job" },
  { key: "industry", label: "Industry", group: "Job" }, { key: "phase", label: "Phase of operation", group: "Job" },
  { key: "scope", label: "Scope description", group: "Job" }, { key: "contact", label: "Customer contact", group: "Job" },
  { key: "eng", label: "Engineer", group: "People and dates" }, { key: "qc", label: "QC reviewer", group: "People and dates" },
  { key: "due", label: "Client due", group: "People and dates" }, { key: "created", label: "Date created", group: "People and dates" },
  { key: "status", label: "Status", group: "Progress", locked: true },
  { key: "days", label: "Days in status", group: "Progress" }, { key: "next", label: "Next step", group: "Progress" },
  { key: "note", label: "Latest note", group: "Progress" }, { key: "hours", label: "Hours logged", group: "Progress" },
  { key: "monitors", label: "Monitors", group: "Field work" }, { key: "plannedDeploy", label: "Planned deploy", group: "Field work" },
  { key: "studyLength", label: "Study length", group: "Field work" }, { key: "actualDeploy", label: "Actual deploy", group: "Field work" },
  { key: "actualPickup", label: "Actual pickup", group: "Field work" }, { key: "daysDeployed", label: "Days deployed", group: "Field work" },
  { key: "delivered", label: "Report provided", group: "Billing" }, { key: "invoiceDate", label: "Invoice sent", group: "Billing" }, { key: "invoice", label: "Invoice #", group: "Billing" },
  { key: "billingComment", label: "Billing comment", group: "Billing" },
];
// QC reviewer is off the main rows (who has the ball shows in the status colour); it is on in the views about QC.
const DEFAULT_COLS: ColKey[] = ["type", "cs", "eng", "status", "days", "due", "next", "note"];
const WITH_QC: ColKey[] = ["type", "cs", "eng", "qc", "status", "days", "due", "next", "note"];

const base: ViewState = { scope: "active", group: "none", sort: "priority", cols: DEFAULT_COLS, eng: [], type: [], customer: [], status: [], quick: [] };
const v = (s: Partial<ViewState>): ViewState => ({ ...base, ...s });

export const SCHEDULE_VIEWS: ViewDef[] = [
  { key: "call", label: "Morning call", state: v({}), hint: "Every active job, top priority first. The Eng Sched." },
  { key: "engineer", label: "By engineer", state: v({ group: "engineer" }), hint: "What's on each engineer's plate, in priority order." },
  { key: "status", label: "By status", state: v({ group: "status", cols: WITH_QC }), hint: "Every active job grouped by where it is: ready to start, in progress, QC, customer, field, on hold." },
  { key: "mine", label: "My queue", state: v({ scope: "mine", cols: WITH_QC }), hint: "Jobs where you're the engineer or QC." },
];
/** Old links (Home tiles, retired views) land on a view with a filter applied on top. */
export const VIEW_ALIASES: Record<string, { view: string; patch?: Partial<ViewState> }> = {
  plates: { view: "engineer" },
  waiting: { view: "status" },
  unassigned: { view: "call", patch: { quick: ["unassigned"] } },
  qc: { view: "status", patch: { status: ["qc"] } },
  customer: { view: "status", patch: { status: ["customer"] } },
  overdue: { view: "call", patch: { quick: ["overdue"], sort: "due:asc" } },
  due: { view: "call", patch: { quick: ["due14"], sort: "due:asc" } },
  stuck: { view: "call", patch: { quick: ["stuck"], sort: "days:desc" } },
};

// The WO Log (D194, D202): the full register, newest WO# first, with the Excel WO Log's columns in its order.
// Same table of work orders as the Schedule; different columns for a different job. No priority number or drag.
const LOG_COLS: ColKey[] = ["created", "customer", "site", "eng", "type", "due", "status", "delivered", "invoiceDate", "invoice", "billingComment", "hours"];
const log = (s: Partial<ViewState>): ViewState => v({ sort: "wo:desc", cols: LOG_COLS, ...s });
export const REGISTER_VIEWS: ViewDef[] = [
  { key: "all", label: "All WOs", state: log({ scope: "all" }), hint: "Every work order, newest first." },
  { key: "open", label: "Open", state: log({}), hint: "Not yet delivered." },
  { key: "ready", label: "Ready to invoice", state: log({ scope: "delivered" }), hint: "Delivered and not closed: the pink rows." },
  { key: "closed", label: "Closed", state: log({ scope: "closed" }), hint: "Invoiced and closed: the green rows." },
];

export const QUICK: { key: QuickKey; label: string; test: (w: WorkOrder) => boolean }[] = [
  { key: "overdue", label: "Overdue", test: (w) => w.dueLate },
  { key: "due14", label: "Due soon (14 days)", test: (w) => w.dueLate || dueKey(w.due) <= dueKey("Dec 16") },
  { key: "stuck", label: "Stuck (14+ days in status)", test: (w) => w.days > 14 },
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

// ---------- Status groups (Jack, 2026-12-04: "everything broken down into what's waiting, what's QC, what's in progress") ----------
export type Bucket = "ready" | "progress" | "qc" | "customer" | "field" | "hold" | "done";
export const BUCKETS: { key: Bucket; label: string; holder: Holder; hint: string }[] = [
  { key: "ready", label: "Ready to start", holder: "None", hint: "Handed off and waiting to be picked up: Request Received, Ready for …, Waiting for Processing" },
  { key: "progress", label: "In progress", holder: "Urban", hint: "An engineer is working it" },
  { key: "qc", label: "QC", holder: "QC", hint: "Waiting for QC or in QC" },
  { key: "customer", label: "Waiting on customer", holder: "Customer", hint: "The customer has the ball" },
  { key: "field", label: "In the field", holder: "Field", hint: "Scheduled or deployed" },
  { key: "hold", label: "On hold", holder: "None", hint: "Put on hold" },
  { key: "done", label: "Delivered", holder: "Billing", hint: "Delivered, not closed" },
];
/** Which status group a job is in. Built on the status kinds in 03 plus who has the ball. */
export function bucketOf(w: WorkOrder): Bucket {
  if (w.flag === "hold") return "hold";
  if (w.status === "Delivered" || w.status === "Closed" || w.status === "Cancelled") return "done";
  const k = statusKind(w.status);
  if (k === "Customer") return "customer";
  if (w.holder === "QC") return "qc";
  if (k === "Field") return "field";
  if (k === "Queue") return "ready";
  return "progress";
}

const GROUP_WORDS: Record<GroupKey, string> = { none: "", engineer: "engineer", status: "status", customer: "customer", type: "WO type", stage: "stage" };
export function parseSort(s: string): { col: ColKey | "wo" | "priority"; dir: "asc" | "desc" } {
  if (s === "due") return { col: "due", dir: "asc" }; // views saved before headings sorted
  if (s === "days") return { col: "days", dir: "desc" };
  const [col, dir] = s.split(":");
  return col && dir ? { col: col as ColKey | "wo", dir: dir === "desc" ? "desc" : "asc" } : { col: "priority", dir: "asc" };
}
export const colLabel = (k: string) => (k === "wo" ? "WO#" : ALL_COLS.find((c) => c.key === k)?.label ?? k);
/** "priority order", "sorted by Client due ↑". */
export function sortWords(s: string) {
  const p = parseSort(s);
  return p.col === "priority" ? "priority order" : `sorted by ${colLabel(p.col)} ${p.dir === "asc" ? "↑" : "↓"}`;
}
const SCOPE_WORDS: Record<Scope, string> = { active: "Active jobs", mine: "My jobs", delivered: "Delivered, not closed", closed: "Closed", all: "All WOs" };
/** A view in words, for the view menu and the "this view is" line: "Active jobs · grouped by engineer · priority order". */
export function describe(s: ViewState): string {
  const f: string[] = [];
  if (s.eng.length) f.push(`engineer: ${s.eng.map((e) => (e ? e : "unassigned")).join(", ")}`);
  if (s.type.length) f.push(`type: ${s.type.join(", ")}`);
  if (s.customer.length) f.push(`customer: ${s.customer.length > 1 ? `${s.customer.length} picked` : s.customer[0]}`);
  if (s.status.length) f.push(`status: ${s.status.map((b) => BUCKETS.find((x) => x.key === b)!.label).join(", ")}`);
  for (const k of s.quick) f.push(QUICK.find((x) => x.key === k)!.label.toLowerCase());
  return [SCOPE_WORDS[s.scope] + (f.length ? `, ${f.join(", ")}` : ""), s.group !== "none" ? `grouped by ${GROUP_WORDS[s.group]}` : "", sortWords(s.sort)].filter(Boolean).join(" · ");
}

/** What a view keeps, line by line, for the Save box: "Filters: Engineer Maya Kim · Type NMP", "Group: Status" … */
export function settingsOf(s: ViewState): { label: string; value: string }[] {
  const f: string[] = [];
  if (s.eng.length) f.push(`Engineer: ${s.eng.map((e) => (e ? personName(e) : "Unassigned")).join(", ")}`);
  if (s.type.length) f.push(`Type: ${s.type.join(", ")}`);
  if (s.customer.length) f.push(`Customer: ${s.customer.join(", ")}`);
  if (s.status.length) f.push(`Status: ${s.status.map((b) => BUCKETS.find((x) => x.key === b)!.label).join(", ")}`);
  for (const k of s.quick) f.push(QUICK.find((x) => x.key === k)!.label);
  const cols = s.cols.map((k) => ALL_COLS.find((c) => c.key === k)?.label ?? k); // in the order shown
  return [
    { label: "Jobs", value: SCOPE_WORDS[s.scope] },
    { label: "Filters", value: f.length ? f.join(" · ") : "None" },
    { label: "Group", value: s.group === "none" ? "No grouping" : GROUP_WORDS[s.group].replace(/^./, (c) => c.toUpperCase()) },
    { label: "Sort", value: sortWords(s.sort).replace(/^./, (c) => c.toUpperCase()) },
    { label: "Columns", value: cols.join(", ") },
  ];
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
  if (group === "status") {
    const longest = (a: RankedWO, b: RankedWO) => b.days - a.days;
    return BUCKETS.map((b) => {
      const list = rows.filter((w) => bucketOf(w) === b.key);
      // Waiting on someone else: longest wait first. Urban's own work stays in priority order.
      return { key: b.key, label: b.label, rows: b.key === "qc" || b.key === "customer" ? [...list].sort(longest) : list, kind: "status" as const };
    }).filter((g) => g.rows.length);
  }
  const keyOf = (w: RankedWO) =>
    group === "customer" ? w.customer : group === "type" ? w.type : STAGE_LABELS[Math.max(0, w.stages.indexOf("current"))];
  const order = group === "stage" ? [...STAGE_LABELS] : [...new Set(rows.map(keyOf))].sort();
  return order.map((k) => ({ key: k, label: k, rows: rows.filter((w) => keyOf(w) === k), kind: group })).filter((g) => g.rows.length);
}

function normSort(s: string): SortKey {
  const p = parseSort(s ?? "priority");
  return p.col === "priority" ? "priority" : `${p.col}:${p.dir}`;
}

/** Views saved before columns could move had no Customer — site or Status entry: put them back in their old place. */
function withFixed(cols: ColKey[]): ColKey[] {
  const out = [...cols];
  if (!out.includes("cs") && !out.includes("customer")) out.splice(out.includes("type") ? out.indexOf("type") + 1 : 0, 0, "cs");
  if (!out.includes("status")) { const i = out.findIndex((c) => c === "days" || c === "due" || c === "next"); out.splice(i < 0 ? out.length : i, 0, "status"); }
  return out;
}

// ---------- Saved views (localStorage in the mock-up; per person or shared in the app, N69) ----------
const STORE = "schedule-views-v1";
export function loadCustom(register: boolean): ViewDef[] {
  try {
    // Views saved before 2026-12-04 may still say group "waiting" or lack the status filter.
    return (JSON.parse(localStorage.getItem(STORE) ?? "[]") as (ViewDef & { register?: boolean })[])
      .filter((x) => !!x.register === register)
      .map((x) => ({ ...x, state: { ...base, ...x.state, group: (x.state.group as string) === "waiting" ? "status" : x.state.group, cols: withFixed((x.state.cols ?? base.cols).filter((c) => c !== "stage")), sort: normSort(x.state.sort) } }));
  } catch { return []; }
}
export function saveCustom(register: boolean, list: ViewDef[]) {
  let all: (ViewDef & { register?: boolean })[] = [];
  try { all = JSON.parse(localStorage.getItem(STORE) ?? "[]"); } catch { /* start fresh */ }
  const others = all.filter((x) => !!x.register !== register);
  localStorage.setItem(STORE, JSON.stringify([...others, ...list.map((x) => ({ ...x, register }))]));
}
