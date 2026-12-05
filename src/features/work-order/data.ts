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
  [["Waiting for Prelim QC", "QC", "Prelim results ready for QC"], ["In Prelim QC", "QC", "Prelim results QC start"], ["Waiting on Customer: Prelim Approval", "Customer", "Prelim results sent to customer"]],
  [["Ready for Report", "Urban", "Prelim results approved"], ["Writing Report", "Urban", "Report started"], ["Waiting for Report QC", "QC", "Report ready for QC"], ["In Report QC", "QC", "Report QC start"], ["Report Edits", "Urban", "Report reviewed"], ["Waiting on Customer: Draft Review", "Customer", "Draft report sent to customer"], ["Delivered", "Billing", "Report sent to customer"]],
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
  const si = STAGE_STATUSES.findIndex((g) => g.some(([s]) => s === to));
  const next = waysOut({ ...w, status: to })[0]?.label ?? "";
  // Rounds (N84): a new loop starts the QC count again; each visit to 'In X QC' adds one; each customer send-back adds one.
  const sameLoop = loopOf(to) === loopOf(w.status);
  const qcRound = isReview(to) ? (sameLoop && w.qcRound ? w.qcRound + 1 : 1) : sameLoop ? w.qcRound : undefined;
  const custRound = holderOf(w.status) === "Customer" && moveKind(w, to) === "back" ? (w.custRound ?? 1) + 1 : w.custRound;
  return {
    status: to, holder: holderOf(to), days: 0, eng, qc, next, qcRound, custRound, dialogField: "", flag: w.flag === "missing" ? "" : w.flag,
    stages: w.stages.map((st, k) => (st === "na" ? "na" : k < si ? "done" : k === si ? "current" : "upcoming")),
  };
}

// ---------- Ways out of a status (N82) ----------
// Real jobs go back and forth with QC and the customer. Each status lists every allowed way out, worded as the
// action, the forward one first. The next-step button shows them all; the status picker stays for anything else.
export interface Way { label: string; to: string; back?: boolean }

const isReview = (s: string) => /^In .+ QC$/.test(s);
/** "Report" for Writing Report, Waiting for / In Report QC, Report Edits and the customer's draft review. */
export function loopOf(s: string) {
  const m = s.match(/^(?:Waiting for |In )(.+) QC$/) ?? s.match(/^(.+) Edits$/);
  if (m) return m[1];
  if (s === "Writing Report" || s === "Waiting on Customer: Draft Review") return "Report";
  if (s === "Modeling") return "Model";
  if (s === "Processing") return "Processing";
  return "";
}

const WAYS: Record<string, (w: WorkOrder) => Way[]> = {
  "Info Review": () => [{ label: "Info complete", to: "Ready for Modeling" }, { label: "Ask customer for info", to: "Waiting on Customer: Info" }],
  "Waiting on Customer: Info": () => [{ label: "Info received", to: "Ready for Modeling" }, { label: "Part received: review", to: "Info Review", back: true }],
  "Ready for Modeling": () => [{ label: "Start modeling", to: "Modeling" }],
  Modeling: () => [{ label: "Send to QC", to: "Waiting for Model QC" }, { label: "Ask customer for info", to: "Waiting on Customer: Info", back: true }],
  "Waiting for Model QC": () => [{ label: "Start QC", to: "In Model QC" }],
  "In Model QC": (w) => [
    { label: "Return with edits", to: "Model Edits" },
    pre(w) ? { label: "Passed: prelim to QC", to: "Waiting for Prelim QC" } : { label: "Passed, no edits", to: "Ready for Report" },
  ],
  "Model Edits": (w) => [
    ...(pre(w) ? [{ label: "Prelim to QC", to: "Waiting for Prelim QC" }, { label: "No prelim: report", to: "Writing Report" }] : [{ label: "Write report", to: "Ready for Report" }]),
    { label: "Another QC round", to: "Waiting for Model QC", back: true },
  ],
  "Waiting for Prelim QC": () => [{ label: "Start QC", to: "In Prelim QC" }],
  "In Prelim QC": () => [{ label: "Passed: to customer", to: "Waiting on Customer: Prelim Approval" }, { label: "Changes needed", to: "Model Edits", back: true }],
  "Waiting on Customer: Prelim Approval": () => [
    { label: "Approved", to: "Ready for Report" },
    { label: "Customer changes", to: "Modeling", back: true },
    { label: "Ends at prelim", to: "Delivered" },
  ],
  "Waiting on Surface Permission": () => [{ label: "Permission in", to: "Scheduled" }],
  Scheduled: () => [{ label: "Deployed", to: "Deployed" }],
  Deployed: () => [{ label: "Picked up", to: "Waiting for Processing" }],
  "Waiting for Processing": () => [{ label: "Start processing", to: "Processing" }],
  Processing: () => [{ label: "Send to QC", to: "Waiting for Processing QC" }],
  "Waiting for Processing QC": () => [{ label: "Start QC", to: "In Processing QC" }],
  "In Processing QC": () => [{ label: "Return with edits", to: "Processing Edits" }, { label: "Passed, no edits", to: "Ready for Report" }],
  "Processing Edits": () => [{ label: "Edits done", to: "Ready for Report" }, { label: "Another QC round", to: "Waiting for Processing QC", back: true }],
  "Ready for Report": () => [{ label: "Start report", to: "Writing Report" }],
  "Writing Report": (w) => [
    { label: "Send to QC", to: "Waiting for Report QC" },
    ...(pre(w) ? [{ label: "Ask customer for info", to: "Waiting on Customer: Info", back: true }] : []),
  ],
  "Waiting for Report QC": () => [{ label: "Start QC", to: "In Report QC" }],
  "In Report QC": () => [
    { label: "Return with edits", to: "Report Edits" },
    { label: "Passed: draft to customer", to: "Waiting on Customer: Draft Review" },
    { label: "Passed: send final", to: "Delivered" },
  ],
  "Report Edits": () => [
    { label: "Draft to customer", to: "Waiting on Customer: Draft Review" },
    { label: "Another QC round", to: "Waiting for Report QC", back: true },
    { label: "No draft: send final", to: "Delivered" },
  ],
  "Waiting on Customer: Draft Review": () => [{ label: "No comments: final", to: "Delivered" }, { label: "Customer comments", to: "Report Edits", back: true }],
};
const pre = (w: WorkOrder) => w.stages[3] !== "na";

/** Every allowed way out of the WO's status, forward first (N82). Empty when the job has no next step. */
export function waysOut(w: WorkOrder): Way[] {
  if (w.status === "Request Received") return w.next ? [{ label: "Start", to: STARTED_STATUS }] : [];
  if (w.status === "Delivered" || w.status === "Closed") return [];
  const flat = flatStatuses(w);
  return (WAYS[w.status]?.(w) ?? []).filter((x) => x.to === "Delivered" || flat.includes(x.to));
}

/** Direction of a move (N83): back, forward, a clean QC pass that jumps the Edits status, or a skip. */
export function moveKind(w: WorkOrder, to: string): "back" | "pass" | "forward" | "skip" {
  const flat = flatStatuses(w);
  const a = flat.indexOf(w.status);
  const b = flat.indexOf(to);
  if (a >= 0 && b >= 0 && b < a) return "back";
  const way = waysOut(w).find((x) => x.to === to);
  // QC returning work with edits is a send-back, though Edits sits after the review in the list.
  if (isReview(w.status) && to.endsWith(" Edits")) return "back";
  if (isReview(w.status) && way && !way.label.startsWith("Return")) return "pass";
  return way || b === a + 1 ? "forward" : "skip";
}

/** Who sent it back, from the status it left (N83): a Review status means QC, a Customer status the customer. */
export function sentBackBy(w: WorkOrder) {
  const h = holderOf(w.status);
  return h === "QC" ? "QC" : h === "Customer" ? "the customer" : "";
}

/** Assigning on Request Received offers to start the job (D165, N53). */
export const STARTED_STATUS = "Info Review";
export const nextAfterStart = (w: WorkOrder) => (w.stages[2] !== "na" ? "Ready for Modeling" : "Scheduled");

/** Flattened status order for this WO, used to write plausible change-log lines. */
function previousStatus(w: WorkOrder) {
  if ((w.custRound ?? 0) >= 2 && holderOf(w.status) !== "Customer" && w.status !== "Modeling" && loopOf(w.status) === "Report") return "Waiting on Customer: Draft Review";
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
  ["Report started", "Report ready for QC", "Report reviewed", "Draft report sent to customer", "Report sent to customer"],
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
export interface LogEntry { when: string; what: string; who: string; note: string; back?: boolean }

// ---------- Rounds (N84, N85) ----------
export interface RoundSummary { title: string; rounds: number; days: number; holder: Holder }

const QC_NOTES = ["Fix receptor labels on fig. 3", "Recheck the night-time Leq", "Tidy the limits table"];
const CUST_NOTES = ["Customer wants the north wall moved 20 ft", "Customer asked for a second receptor", "Customer comments: wording in section 4"];
/** Customer loop the job is in, by where it stands now. */
const custLoop = (w: WorkOrder) => (loopOf(w.status) === "Report" ? { title: "Customer draft review", out: "Waiting on Customer: Draft Review", back: "Report Edits" } : { title: "Customer prelim approval", out: "Waiting on Customer: Prelim Approval", back: "Modeling" });

/** The back-and-forth on this job, one line per loop (N85). Sample: built from the round counts. */
export function roundsFor(w: WorkOrder): RoundSummary[] {
  const out: RoundSummary[] = [];
  const loop = loopOf(w.status);
  if (loop && w.qcRound) out.push({ title: `${loop} QC`, rounds: w.qcRound, days: w.qcRound * 2 + 1, holder: "QC" });
  if (w.custRound) out.push({ title: custLoop(w).title, rounds: w.custRound, days: w.custRound * 5 + 2, holder: "Customer" });
  return out;
}

/** Status-history lines for the earlier rounds (sample), newest first. */
function roundLines(w: WorkOrder): LogEntry[] {
  const out: LogEntry[] = [];
  const who = personName(w.eng || "VR");
  const rev = personName(w.qc || "BJ");
  let d = w.days + 1;
  const loop = loopOf(w.status);
  const c = custLoop(w);
  // The latest move (already in the log) may itself be the customer's last send-back.
  const latestIsCust = previousStatus(w) === c.out && w.status === c.back;
  for (let k = (w.custRound ?? 1) - 1; k >= 1; k--) {
    if (!(latestIsCust && k === (w.custRound ?? 1) - 1)) out.push({ when: `${daysAgo(d)}, 4:10`, what: `Status: ${c.out} → ${c.back}`, who, note: `Customer round ${k}: ${CUST_NOTES[(k - 1) % 3]}`, back: true });
    out.push({ when: `${daysAgo(d + 6)}, 11:30`, what: `Status: ${c.back === "Modeling" ? "In Prelim QC" : "Report Edits"} → ${c.out}`, who, note: "" });
    d += 8;
  }
  if (loop && (w.qcRound ?? 0) >= 2) {
    for (let k = w.qcRound! - 1; k >= 1; k--) {
      out.push({ when: `${daysAgo(d)}, 9:40`, what: `Status: ${loop} Edits → Waiting for ${loop} QC`, who, note: "Edits done" });
      out.push({ when: `${daysAgo(d + 1)}, 2:05`, what: `Status: In ${loop} QC → ${loop} Edits`, who: rev, note: `QC round ${k}: ${QC_NOTES[(k - 1) % 3]}`, back: true });
      d += 3;
    }
  }
  return out;
}

export function changeLogFor(w: WorkOrder): LogEntry[] {
  if (w.wo === "E260412") return CHANGE_LOG;
  const ms = milestonesFor(w).filter((m) => m.state === "dated");
  const created = ms[0]?.date ?? daysAgo(w.days);
  const out: LogEntry[] = [];
  if (w.flag === "hold") out.push({ when: `${daysAgo(w.days)}, 10:20`, what: "Put on hold", who: "Vince Romero", note: "Customer reviewing scope" });
  if (w.status !== "Request Received") {
    const back = moveKind({ ...w, status: previousStatus(w) }, w.status) === "back";
    out.push({ when: `${daysAgo(w.days)}, 9:12`, what: `Status: ${previousStatus(w)} → ${w.status}`, who: personName(w.eng || "VR"), note: w.note && back ? w.note : "", back });
    out.push(...roundLines(w));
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
