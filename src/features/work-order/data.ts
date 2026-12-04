// Extra made-up sample data for the work order page, the peek panel and the status picker.
// The detail in src/mock/data.ts (MILESTONES, WO_TIME, CHANGE_LOG) is written for E260412; other WOs get
// plausible detail generated from their stage track, so every row on the Schedule opens to a page that adds up.
import type { Holder, StageState, TimesheetState } from "@/ui";
import { CHANGE_LOG, CUSTOMERS, FEED, MILESTONES, MISSING_FIELDS, PEOPLE, WORK_ORDERS, WO_TIME, type MilestoneState, type WorkOrder } from "@/mock/data";

export const TODAY = new Date(2026, 11, 2);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Nov 26" for a date n days before Dec 2. */
export function daysAgo(n: number) {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export const personName = (initials: string) => PEOPLE.find((p) => p.initials === initials)?.name ?? initials;
export const ENGINEERS = PEOPLE.filter((p) => p.role === "Engineer" && p.department === "Engineering" && p.active);
/** QC reviewers: the engineering managers in the sample data. */
export const PEOPLE_QC = PEOPLE.filter((p) => p.role === "Manager" && p.department === "Engineering" && p.active);

// ---------- Status list (made up from the PRD status tables in 03; the real one is per WO type) ----------
export const STAGES = ["Prelim", "Field", "Model", "Prelim res.", "Report"] as const;
/** [status, holder, the milestone it stamps]. */
type S = [string, Holder, string];
const STAGE_STATUSES: S[][] = [
  [["Request Received", "Urban", "Request received"], ["Info Review", "Urban", "Information review start"], ["Waiting on Customer: Info", "Customer", "Information request sent"], ["Waiting on Surface Permission", "Customer", "Locations approved by customer"]],
  [["Scheduled", "Field", "Deploy scheduled"], ["Deployed", "Field", "Monitors deployed"], ["Waiting for Processing", "Urban", "Monitors picked up"], ["Processing", "Urban", "Data processing started"], ["Waiting for Processing QC", "QC", "Data processing ready for QC"], ["In Processing QC", "QC", "Data processing QC start"], ["Processing Edits", "Urban", "Data processing checked"]],
  [["Ready for Modeling", "Urban", "Prelim info received"], ["Modeling", "Urban", "Modeling started"], ["Waiting for Model QC", "QC", "Model ready for QC"], ["In Model QC", "QC", "Model QC start"], ["Model Edits", "Urban", "Model reviewed"]],
  [["Prelim Results Draft", "Urban", "Prelim results started"], ["Waiting for Prelim QC", "QC", "Prelim results ready for QC"], ["In Prelim QC", "QC", "Prelim results QC start"], ["Waiting on Customer: Prelim Approval", "Customer", "Prelim results sent to customer"]],
  [["Ready for Report", "Urban", "Prelim results approved"], ["Writing Report", "Urban", "Report started"], ["Waiting for Report QC", "QC", "Report ready for QC"], ["In Report QC", "QC", "Report QC start"], ["Report Edits", "Urban", "Report reviewed"], ["Delivered", "Billing", "Report sent to customer"]],
];

export function holderOf(status: string): Holder {
  for (const g of STAGE_STATUSES) for (const [s, h] of g) if (s === status) return h;
  return "Urban";
}
export function milestoneOf(status: string): string {
  for (const g of STAGE_STATUSES) for (const [s, , m] of g) if (s === status) return m;
  return status;
}

/** Statuses grouped by the stages this WO's type uses (n/a stages drop out). */
export function statusGroups(w: WorkOrder) {
  return STAGES.map((stage, i) => ({ stage, index: i, state: w.stages[i], statuses: STAGE_STATUSES[i].map(([status, holder]) => ({ status, holder })) }))
    .filter((g) => g.state !== "na");
}
const flatStatuses = (w: WorkOrder) => statusGroups(w).flatMap((g) => g.statuses.map((s) => s.status));

/** Branches, not steps: waiting on the customer and edit rounds happen only on some jobs, so jumping past them is not a skip. */
const optional = (status: string) => status.startsWith("Waiting on") || status.endsWith("Edits");

/** The next-step button says "Model QC"; the status it moves to is "Waiting for Model QC". */
export function targetOf(w: WorkOrder, label: string) {
  if (label === "Start") return STARTED_STATUS;
  const flat = flatStatuses(w);
  if (flat.includes(label)) return label;
  return flat.find((s) => s === `Waiting for ${label.replace("Prelim Results", "Prelim")}`) ?? label;
}

/** Milestones jumped over by a move forward (D132). Moving back (a QC return) skips nothing. */
export function skippedBetween(w: WorkOrder, to: string) {
  const flat = flatStatuses(w);
  const a = flat.indexOf(w.status);
  const b = flat.indexOf(to);
  if (a < 0 || b <= a + 1) return [];
  return flat.slice(a + 1, b).filter((s) => !optional(s)).map((s) => ({ status: s, milestone: milestoneOf(s) }));
}

/** What the WO looks like after the move (mock-up only: the store patch). */
export function applyMove(w: WorkOrder, to: string, eng: string, qc: string): Partial<WorkOrder> {
  const flat = flatStatuses(w);
  const i = flat.indexOf(to);
  const next = flat.slice(i + 1).find((s) => !optional(s)) ?? "";
  const si = STAGE_STATUSES.findIndex((g) => g.some(([s]) => s === to));
  return {
    status: to, holder: holderOf(to), days: 0, eng, qc, next, dialogField: "", flag: w.flag === "missing" ? "" : w.flag,
    stages: w.stages.map((st, k) => (st === "na" ? "na" : k < si ? "done" : k === si ? "current" : "upcoming")),
  };
}

/** Assigning on Request Received offers to start the job (D165, N53). */
export const STARTED_STATUS = "Info Review";
export const nextAfterStart = (w: WorkOrder) => (w.stages[2] !== "na" ? "Ready for Modeling" : "Scheduled");

/** Flattened status order for this WO, used to write plausible change-log lines. */
function previousStatus(w: WorkOrder) {
  const flat = flatStatuses(w);
  const i = flat.indexOf(w.status);
  return i > 0 ? flat[i - 1] : "Request Received";
}

// ---------- Milestones ----------
export interface Milestone { stage: string; name: string; date: string; how: string; who: string; state: MilestoneState; current?: boolean }

const MS_BY_STAGE = [
  ["Request received", "Information review start", "Prelim info received", "Information complete"],
  ["Deploy scheduled", "Deployed", "Picked up", "Processing complete"],
  ["Modeling started", "Model ready for QC", "Model reviewed"],
  ["Prelim results ready for QC", "Prelim results sent to customer", "Prelim results approved"],
  ["Report started", "Report ready for QC", "Report reviewed", "Report sent to customer"],
];

export function milestonesFor(w: WorkOrder): Milestone[] {
  if (w.wo === "E260412") return MILESTONES;
  const rows: Milestone[] = [];
  STAGES.forEach((stage, i) => {
    const st: StageState = w.stages[i];
    if (st === "na") return;
    MS_BY_STAGE[i].forEach((name, j) => {
      const dated = st === "done" || (st === "current" && j === 0);
      rows.push({ stage: j === 0 ? stage : "", name, date: "", how: dated ? "on the day" : "", who: "", state: dated ? "dated" : "notyet", current: st === "current" && j === 0 });
    });
  });
  // Date the dated rows backwards from the day the job entered its current status, three days apart.
  const dated = rows.filter((r) => r.state === "dated");
  dated.forEach((r, k) => {
    r.date = daysAgo(w.days + (dated.length - 1 - k) * 3);
    r.who = k === 0 ? "VR" : w.eng || "VR";
  });
  return rows;
}

// ---------- Time on the WO ----------
export interface WoTimeEntry { date: string; person: string; task: string; sub: string; hours: number; state: TimesheetState }

const TASK_BY_STAGE: [string, string][] = [
  ["Project Administrative", "Job Setup"], ["Field Work", "Deployment"], ["Modeling", "Base Model"], ["Modeling", "Preliminary Results Draft"], ["Report", "Draft"],
];

export function timeFor(w: WorkOrder): WoTimeEntry[] {
  if (w.wo === "E260412") {
    // WO_TIME plus one submitted line, so the entries add up to the 31.5 h the Schedule shows.
    const extra: WoTimeEntry = { date: "Nov 24", person: "Maya Kim", task: "Modeling", sub: "Base Model", hours: 2, state: "Submitted" };
    return [...WO_TIME.slice(0, 5), extra, ...WO_TIME.slice(5)];
  }
  if (!w.hours) return [];
  const tasks = TASK_BY_STAGE.filter((_, i) => w.stages[i] === "done" || w.stages[i] === "current");
  const list = tasks.length ? tasks : [TASK_BY_STAGE[0]];
  const each = Math.round((w.hours / list.length) * 2) / 2;
  const person = personName(w.eng || "VR");
  const out = list.map(([task, sub], i) => ({
    date: daysAgo(w.days + (list.length - 1 - i) * 4),
    person,
    task,
    sub,
    hours: i === list.length - 1 ? w.hours - each * (list.length - 1) : each,
    state: "Approved" as TimesheetState,
  }));
  if (w.status !== "Delivered") {
    out[out.length - 1].state = "Draft";
    if (out.length > 1) out[out.length - 2].state = "Submitted";
  }
  return out.reverse();
}

export function hoursByTask(entries: WoTimeEntry[]) {
  const total = entries.reduce((s, e) => s + e.hours, 0);
  const m = new Map<string, number>();
  entries.forEach((e) => m.set(e.task, (m.get(e.task) ?? 0) + e.hours));
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([task, hours]) => ({ task, hours, pct: total ? Math.round((hours / total) * 100) : 0 }));
}

// ---------- Change log ----------
export interface LogEntry { when: string; what: string; who: string; note: string }

export function changeLogFor(w: WorkOrder): LogEntry[] {
  if (w.wo === "E260412") return CHANGE_LOG;
  const ms = milestonesFor(w).filter((m) => m.state === "dated");
  const created = ms[0]?.date ?? daysAgo(w.days);
  const out: LogEntry[] = [];
  if (w.flag === "hold") out.push({ when: `${daysAgo(w.days)}, 10:20`, what: "Put on hold", who: "Vince Romero", note: "Customer reviewing scope" });
  if (w.status !== "Request Received") {
    out.push({ when: `${daysAgo(w.days)}, 9:12`, what: `Status: ${previousStatus(w)} → ${w.status}`, who: personName(w.eng || "VR"), note: "" });
  }
  if (w.eng) {
    out.push({ when: `${created}, 8:30`, what: `Assigned engineer: ${personName(w.eng)}${w.qc ? ` · QC: ${personName(w.qc)}` : ""}`, who: "Vince Romero", note: "" });
  }
  out.push({ when: `${created}, 8:05`, what: "Work order created", who: "Vince Romero", note: w.flag === "rev" ? "Revision 2 of the original WO" : "" });
  return out;
}

// ---------- Notes ----------
export interface Note { initials: string; who: string; when: string; text: string; system: boolean }

export function notesFor(w: WorkOrder): Note[] {
  if (w.wo === "E260412") return FEED;
  const out: Note[] = [];
  if (w.note) out.push({ initials: w.eng || "VR", who: personName(w.eng || "VR"), when: daysAgo(Math.min(w.days, 3)), text: w.note, system: false });
  if (w.status !== "Request Received") {
    out.push({ initials: "·", who: "System", when: daysAgo(w.days), text: `${previousStatus(w)} → ${w.status}, by ${personName(w.eng || "VR")}`, system: true });
  }
  out.push({ initials: "·", who: "System", when: milestonesFor(w)[0]?.date || daysAgo(w.days), text: "Work order created, by Vince Romero", system: true });
  return out;
}

// ---------- Summary, scope, ambient ----------
const PHASE: Record<string, string> = { AMB: "Operations", NMP: "Drilling · Completion", NIA: "Permitting", SIG: "Operations", CM: "Operations", CR: "Operations", Other: "—" };

const SCOPE: Record<string, (w: WorkOrder) => string> = {
  AMB: (w) => `Ambient sound survey at ${w.site}. Monitors out for a weekend study; report against the baseline limits.`,
  NMP: (w) => `Noise model for drilling and completion at ${w.site} against residential limits. Wall layout options if over limit.`,
  NIA: (w) => `Noise impact assessment at ${w.site} for the permit application. Model, prelim results, then report.`,
  SIG: (w) => `Sound level survey at ${w.site} with drone imagery to place equipment, then model and report.`,
  CM: (w) => `Compliance monitoring at ${w.site}. Field deployment and pickup only, no report.`,
  CR: (w) => `Complaint response at ${w.site}. Measure, compare against limits, short report to the customer.`,
  Other: (w) => `Work at ${w.site}.`,
};

export function scopeFor(w: WorkOrder) {
  if (w.wo === "E260412") return "Noise model for drilling and completion on Pad 14 against residential limits. Two receptors to the NE. Wall layout options if over limit.";
  return SCOPE[w.type](w);
}

/** Fields a later status asks for that are still empty (shown as MISSING flags and wheat needed-by prompts). */
export function missingFor(w: WorkOrder) {
  return MISSING_FIELDS.filter(([wo]) => wo === w.wo).map(([, field, asked]) => ({ field, neededBy: asked.replace("asked by ", "") }));
}

/** Missing fields a move to `to` needs: those needed by `to` or by any status it jumps over (D114, N50). */
export function neededFor(w: WorkOrder, to: string) {
  const flat = flatStatuses(w);
  const t = flat.indexOf(to);
  return missingFor(w).filter((m) => { const i = flat.indexOf(m.neededBy); return i >= 0 && i <= t; });
}

export interface SummaryField { k: string; v: string; needed?: boolean }

export function summaryFor(w: WorkOrder): SummaryField[] {
  const missing = missingFor(w);
  const contact = missing.find((m) => m.field === "Customer contact");
  const others = missing.filter((m) => m !== contact);
  const received = milestonesFor(w)[0]?.date;
  return [
    { k: "Customer", v: w.customer },
    { k: "Site", v: w.site },
    { k: "Industry", v: CUSTOMERS.find((c) => c.name === w.customer)?.industry ?? "—" },
    { k: "Phase", v: PHASE[w.type] },
    contact ? { k: "Contact", v: `Add contact · needed by ${contact.neededBy}`, needed: true } : { k: "Contact", v: "Site operations lead" },
    ...others.map((m) => ({ k: m.field, v: `Add ${m.field.toLowerCase()} · needed by ${m.neededBy}`, needed: true })),
    { k: "Request received", v: received ? `${received}, 2026` : "—" },
  ];
}

/** The ambient job linked to a model job, or the model job an ambient is for (D58). */
export function ambientFor(w: WorkOrder) {
  const ambient = WORK_ORDERS.find((x) => x.note === `Ambient for ${w.wo}`);
  const forWo = w.note.startsWith("Ambient for ") ? WORK_ORDERS.find((x) => `Ambient for ${x.wo}` === w.note) : undefined;
  const needsAmbient = w.type === "NMP" || w.type === "NIA";
  return { ambient, forWo, needsAmbient };
}

// ---------- Billing ----------
export interface Invoice { date: string; no: string; by: string }

export function invoicesFor(w: WorkOrder): Invoice[] {
  if (w.wo === "E260348") return [{ date: "Nov 28, 2026", no: "4471", by: "Kara Bell" }];
  return [];
}

export function billingCommentFor(w: WorkOrder) {
  if (w.wo === "E260412") return "Prelim results gate the first invoice. If the customer stops at wall layouts, bill prelim only.";
  if (w.wo === "E260360") return "Customer stopped at prelim results. Bill prelim only.";
  return "";
}
