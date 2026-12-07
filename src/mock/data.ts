// Made-up sample data only: this repo is public. No real people, customers or hours.
// Ported from the Claude Design handoff (Urban PM.dc.html, Dec 2 2026), with three customer names changed
// so none matches a real site or company.
import type { Holder, StageState, TimesheetState } from "@/ui";

export type WoType = "AMB" | "NMP" | "NIA" | "SIG" | "CM" | "CR" | "Other";
export const WO_TYPES: WoType[] = ["AMB", "NMP", "NIA", "SIG", "CM", "CR", "Other"];
export type WoFlag = "" | "missing" | "hold" | "rev";

export interface WorkOrder {
  wo: string;
  type: WoType;
  customer: string;
  site: string;
  eng: string; // initials, "" = unassigned
  qc: string;
  stages: StageState[];
  status: string;
  holder: Holder;
  days: number; // days in status
  due: string; // client due, display
  dueLate: boolean;
  next: string; // main allowed next status, "" = none
  note: string; // latest note
  flag: WoFlag;
  link: string; // linked ambient flag text
  /** A field the next move needs, so the status dialog opens (N50, N51). */
  dialogField: string;
  hours: number;
  /** Visits to the current loop's 'In X QC' status (N84); the chip shows from 2. */
  qcRound?: number;
  /** Customer rounds on this job: 1 + each time the customer sent it back (N84); the chip shows from 2. */
  custRound?: number;
}

const ST: Record<string, StageState> = { d: "done", c: "current", u: "upcoming", n: "na" };
const stages = (s: string) => s.split("").map((c) => ST[c]);

type Row = [string, WoType, string, string, string, string, string, string, Holder, number, string, boolean, string, string, WoFlag, string, string, number];
const ROWS: Row[] = [
  ["E260398", "AMB", "Mesa Midstream", "CS-3", "MK", "BJ", "ddnnc", "Report Edits", "Urban", 2, "Dec 3", true, "Draft Review", "Edits back from QC; draft to customer Thu", "", "", "", 41.5],
  ["E260412", "NMP", "Ridgeline Energy", "Pad 14", "MK", "BJ", "dncuu", "Modeling", "Urban", 6, "Dec 9", false, "Model QC", "Waiting on wall heights from customer", "", "AMB · Deployed", "", 31.5],
  ["E260383", "NMP", "Cobalt Data Center", "Bldg 1", "DP", "VR", "dncuu", "Waiting for Model QC", "QC", 15, "Dec 12", false, "In Model QC", "Handed to QC 11/17", "", "", "", 38],
  ["E260401", "NIA", "Sagebrush Midstream", "Station 4", "SL", "BJ", "cnuuu", "Waiting on Customer: Info", "Customer", 16, "Dec 15", false, "Ready for Modeling", "2nd follow-up sent 11/28", "missing", "", "", 9.5],
  ["E260390", "AMB", "Mesa Midstream", "CS-1", "DP", "BJ", "dcnnu", "Deployed", "Field", 4, "Dec 19", false, "Waiting for Processing", "3 monitors · weekend study", "", "", "Actual pickup date", 14],
  ["E260405", "SIG", "Sagebrush Midstream", "Unit 7", "DP", "VR", "dcunu", "Processing", "Urban", 1, "Dec 18", false, "Processing QC", "PIX4D run started", "", "", "", 22],
  ["E260386", "NMP", "Ridgeline Energy", "Pad 11", "MK", "BJ", "dndcu", "Waiting on Customer: Prelim Approval", "Customer", 9, "Dec 14", false, "Ready for Report", "Second wall layout sent 11/23", "", "", "", 46],
  ["E260392", "AMB", "Juniper Basin Energy", "Well 22", "AR", "BJ", "ddnnc", "In Report QC", "QC", 1, "Dec 11", false, "Report Edits", "", "", "", "", 33],
  ["E260413", "AMB", "Ridgeline Energy", "Pad 14 ambient", "SL", "BJ", "dcnnu", "Deployed", "Field", 3, "Dec 22", false, "Waiting for Processing", "Ambient for E260412", "", "", "Actual pickup date", 11],
  ["E260377 R2", "NMP", "Ridgeline Energy", "Pad 9", "MK", "", "cnuuu", "Request Received", "Urban", 0, "—", false, "Start", "Customer moved the pad", "rev", "", "", 0],
  ["E260371", "AMB", "Peak Gas Operating", "Site 12", "AR", "BJ", "cnnnu", "Waiting on Surface Permission", "Customer", 21, "Jan 8", false, "Scheduled", "Land team chasing owner", "", "", "", 7],
  ["EO260041", "CM", "Mesa Midstream", "CS-5", "SL", "", "dcnnn", "Scheduled", "Field", 2, "Dec 5", false, "Deployed", "Deploy Fri 12/5", "", "", "Actual deploy date", 6],
  ["E260415", "AMB", "Cobalt Data Center", "Bldg 2", "", "", "cnnnu", "Request Received", "Urban", 1, "Dec 20", false, "", "", "", "", "", 0],
  ["E260416", "NMP", "Cobalt Data Center", "Bldg 2", "", "", "cnuuu", "Request Received", "Urban", 1, "Jan 6", false, "", "", "", "", "", 0],
  ["E260365", "CR", "Sagebrush Midstream", "Unit 2", "SL", "VR", "ddnnu", "Ready for Report", "None", 22, "—", false, "", "Hold since 11/10 · customer reviewing scope", "hold", "", "", 18],
  ["E260360", "NMP", "Peak Gas Operating", "Site 4", "DP", "BJ", "ddddd", "Delivered", "Billing", 8, "Nov 20", false, "", "Prelim only, bill 50%", "", "", "", 52],
  ["E260352", "AMB", "Juniper Basin Energy", "Well 17", "AR", "BJ", "ddnnd", "Delivered", "Billing", 12, "Nov 14", false, "", "", "", "", "", 36],
  ["E260348", "CR", "Sagebrush Midstream", "Unit 1", "SL", "VR", "ddnnd", "Delivered", "Billing", 3, "Nov 26", false, "", "Invoice 4471 sent 11/28", "", "", "", 24],
  // Finished jobs, for the WO Log (D202): closed rows show green, cancelled rows grey.
  ["E260341", "NMP", "Ridgeline Energy", "Pad 7", "MK", "BJ", "ddddd", "Closed", "None", 20, "Nov 6", false, "", "", "", "", "", 61],
  ["E260338", "AMB", "Mesa Midstream", "CS-2", "AR", "BJ", "ddnnd", "Closed", "None", 24, "Nov 3", false, "", "", "", "", "", 29],
  ["E260335", "SIG", "Sagebrush Midstream", "Unit 3", "DP", "VR", "ddnnd", "Closed", "None", 30, "Oct 28", false, "", "", "", "", "", 44],
  ["E260331", "NIA", "Juniper Basin Energy", "Well 12", "SL", "BJ", "dnddd", "Closed", "None", 35, "Oct 22", false, "", "", "", "", "", 58],
  ["E260344", "AMB", "Peak Gas Operating", "Site 2", "TW", "", "dnnnn", "Cancelled", "None", 18, "—", false, "", "Customer cancelled the study", "", "", "", 3],
];

const HANDED_OFF: WorkOrder[] = ROWS.map((a) => ({
  wo: a[0], type: a[1], customer: a[2], site: a[3], eng: a[4], qc: a[5], stages: stages(a[6]), status: a[7], holder: a[8],
  days: a[9], due: a[10], dueLate: a[11], next: a[12], note: a[13], flag: a[14], link: a[15], dialogField: a[16], hours: a[17],
}));

// ---------- More jobs, so the Schedule is about as full as the real Eng Sched (added for the Schedule review) ----------
// Stage of each status (0 Prelim, 1 Field, 2 Model, 3 Prelim results, 4 Report), its holder, the main next step,
// and the field the next move asks for. A sketch of the Status Map for sample data only.
const STATUS_INFO: Record<string, { holder: Holder; stage: number; next: (t: WoType) => string; ask?: string }> = {
  "Request Received": { holder: "Urban", stage: 0, next: () => "Start" },
  "Info Review": { holder: "Urban", stage: 0, next: (t) => (["NMP", "NIA", "SIG"].includes(t) ? "Ready for Modeling" : "Scheduled") },
  "Waiting on Surface Permission": { holder: "Customer", stage: 0, next: () => "Scheduled" },
  "Waiting on Customer: Info": { holder: "Customer", stage: 0, next: (t) => (["NMP", "NIA", "SIG"].includes(t) ? "Ready for Modeling" : "Scheduled") },
  "Ready for Modeling": { holder: "Urban", stage: 2, next: () => "Modeling" },
  Modeling: { holder: "Urban", stage: 2, next: () => "Model QC" },
  "Waiting for Model QC": { holder: "QC", stage: 2, next: () => "In Model QC" },
  "In Model QC": { holder: "QC", stage: 2, next: () => "Model Edits" },
  "Waiting on Customer: Prelim Approval": { holder: "Customer", stage: 3, next: () => "Ready for Report" },
  Scheduled: { holder: "Field", stage: 1, next: () => "Deployed", ask: "Actual deploy date" },
  Deployed: { holder: "Field", stage: 1, next: () => "Waiting for Processing", ask: "Actual pickup date" },
  "Waiting for Processing": { holder: "Urban", stage: 1, next: () => "Processing" },
  Processing: { holder: "Urban", stage: 1, next: () => "Processing QC" },
  "Writing Report": { holder: "Urban", stage: 4, next: () => "Report QC" },
  "Waiting for Processing QC": { holder: "QC", stage: 1, next: () => "In Processing QC" },
  "Ready for Report": { holder: "Urban", stage: 4, next: () => "Writing Report" },
  "Waiting for Report QC": { holder: "QC", stage: 4, next: () => "In Report QC" },
  "In Report QC": { holder: "QC", stage: 4, next: () => "Report Edits" },
  "Report Edits": { holder: "Urban", stage: 4, next: () => "Draft Review" },
  "Model Edits": { holder: "Urban", stage: 2, next: (t) => (["NMP", "NIA"].includes(t) ? "Prelim QC" : "Writing Report") },
  "Waiting on Customer: Draft Review": { holder: "Customer", stage: 4, next: () => "Delivered" },
};
const STAGES_USED: Record<WoType, number[]> = { AMB: [0, 1, 4], NMP: [0, 2, 3, 4], NIA: [0, 2, 3, 4], SIG: [0, 1, 2, 4], CM: [0, 1], CR: [0, 1, 4], Other: [0] };

type Extra = [string, WoType, string, string, string, string, string, number, string, boolean, string];
const EXTRA: Extra[] = [
  ["E260417", "NMP", "Ridgeline Energy", "Pad 16", "SL", "BJ", "Info Review", 2, "Dec 18", false, "Kickoff call Tue"],
  ["E260418", "AMB", "Mesa Midstream", "CS-7", "TW", "BJ", "Scheduled", 5, "Dec 16", false, "Deploy Mon 12/7"],
  ["E260408", "NMP", "Peak Gas Operating", "Site 9", "DP", "BJ", "Modeling", 3, "Dec 10", false, "Barrier option B"],
  ["E260409", "NIA", "Cobalt Data Center", "Bldg 3", "AR", "VR", "Ready for Modeling", 4, "Dec 17", false, "Info complete 11/28"],
  ["E260403", "AMB", "Juniper Basin Energy", "Well 25", "TW", "BJ", "Writing Report", 2, "Dec 8", false, ""],
  ["E260399", "NMP", "Sagebrush Midstream", "Station 2", "SL", "BJ", "Model Edits", 1, "Dec 11", false, "Drafting prelim results, two receptor options"],
  ["E260396", "AMB", "Ridgeline Energy", "Pad 12", "AR", "BJ", "Waiting for Processing QC", 2, "Dec 9", false, "Wind data gap Sat flagged"],
  ["E260394", "SIG", "Peak Gas Operating", "Site 3", "DP", "VR", "In Model QC", 3, "Dec 7", false, ""],
  ["E260391", "NMP", "Mesa Midstream", "CS-2", "MK", "BJ", "Writing Report", 4, "Nov 30", true, "Customer moved the date up"],
  ["E260389", "AMB", "Cobalt Data Center", "Bldg 1 ambient", "TW", "BJ", "Deployed", 2, "Dec 15", false, "Pickup Fri"],
  ["E260387", "CR", "Ridgeline Energy", "Pad 8", "SL", "VR", "Waiting on Customer: Info", 11, "Dec 21", false, "Need equipment list"],
  ["E260385", "NIA", "Juniper Basin Energy", "Well 20", "DP", "BJ", "Waiting on Customer: Prelim Approval", 18, "Dec 12", false, "Chased 11/30"],
  ["E260382", "AMB", "Sagebrush Midstream", "Unit 4", "AR", "BJ", "In Report QC", 2, "Dec 6", false, ""],
  ["E260380", "NMP", "Cobalt Data Center", "Bldg 4", "MK", "VR", "Waiting for Model QC", 5, "Dec 13", false, ""],
  ["E260378", "SIG", "Mesa Midstream", "CS-4", "TW", "VR", "Ready for Report", 3, "Dec 10", false, "Processing checked 11/30"],
  ["E260376", "CM", "Peak Gas Operating", "Site 7", "SL", "", "Scheduled", 3, "Dec 8", false, "Monthly visit"],
  ["E260374", "NMP", "Ridgeline Energy", "Pad 5", "DP", "BJ", "Report Edits", 1, "Dec 3", true, "QC notes back today"],
  ["E260372", "AMB", "Mesa Midstream", "CS-6", "MK", "BJ", "Waiting for Processing", 1, "Dec 14", false, "Monitors back Mon"],
  ["E260369", "NIA", "Sagebrush Midstream", "Unit 9", "AR", "VR", "Modeling", 7, "Nov 30", true, "Waiting on terrain data"],
  ["E260419", "AMB", "Cobalt Data Center", "Bldg 5", "", "", "Request Received", 0, "Jan 12", false, ""],
  ["E260420", "NMP", "Peak Gas Operating", "Site 14", "", "", "Request Received", 2, "Dec 23", false, "Customer sent site plan"],
  ["E260367", "CR", "Juniper Basin Energy", "Well 9", "TW", "VR", "Waiting on Customer: Info", 26, "—", false, "No reply since 11/6"],
  ["E260364", "NMP", "Mesa Midstream", "CS-8", "SL", "BJ", "Waiting for Report QC", 4, "Dec 9", false, "Handed to QC 11/28"],
  ["E260362", "AMB", "Ridgeline Energy", "Pad 3", "DP", "BJ", "Waiting on Surface Permission", 15, "Jan 15", false, "Landowner hasn't signed"],
  ["E260357", "AMB", "Peak Gas Operating", "Site 2", "AR", "BJ", "Waiting on Customer: Draft Review", 6, "Dec 10", false, "Draft sent 11/26"],
  ["E260359", "NIA", "Mesa Midstream", "CS-9", "MK", "VR", "Report Edits", 1, "Dec 8", false, "Customer comments on the draft back 12/1"],
];

/** Sample back-and-forth (N84): QC rounds on the current loop, customer rounds on the job. */
const ROUNDS: Record<string, Pick<WorkOrder, "qcRound" | "custRound">> = {
  E260374: { qcRound: 2 },
  E260396: { qcRound: 1 },
  E260386: { custRound: 2 },
  E260359: { qcRound: 1, custRound: 2 },
  E260357: { qcRound: 1, custRound: 1 },
  E260382: { qcRound: 3 },
};

const EXTRA_WOS: WorkOrder[] = EXTRA.map(([wo, type, customer, site, eng, qc, status, days, due, dueLate, note], i) => {
  const info = STATUS_INFO[status];
  const used = STAGES_USED[type];
  return {
    wo, type, customer, site, eng, qc, status, holder: info.holder, days, due, dueLate, note,
    stages: [0, 1, 2, 3, 4].map((n): StageState => (!used.includes(n) ? "na" : n < info.stage ? "done" : n === info.stage ? "current" : "upcoming")),
    next: status === "Request Received" && !eng ? "" : info.next(type),
    flag: "", link: "", dialogField: info.ask ?? "", hours: Math.round((days * 1.5 + info.stage * 6 + (i % 5) * 2) * 2) / 2,
  };
});

// Every open job has a next step; a new one's is "Start", and the status box asks for the engineer (D171).
export const WORK_ORDERS: WorkOrder[] = [...HANDED_OFF, ...EXTRA_WOS]
  .map((w) => (w.status === "Request Received" && !w.next ? { ...w, next: "Start" } : w))
  .map((w) => ({ ...w, ...ROUNDS[w.wo] }));

export const customerSite = (w: WorkOrder) => `${w.customer} — ${w.site}`;
export const findWO = (id: string | undefined) => WORK_ORDERS.find((w) => w.wo === id);

/** Delivered, closed and cancelled jobs are finished: off the Schedule, no new hours. */
export const isDone = (status: string) => status === "Delivered" || status === "Closed" || status === "Cancelled";

/** Active jobs in priority order: on-hold jobs drop out of the numbering and go to the bottom (D51). */
export function prioritised(list: WorkOrder[] = WORK_ORDERS) {
  const active = list.filter((w) => !isDone(w.status));
  const ordered = [...active.filter((w) => w.flag !== "hold"), ...active.filter((w) => w.flag === "hold")];
  let n = 0;
  return ordered.map((w) => ({ ...w, priority: w.flag === "hold" ? "—" : String(++n) }));
}

// ---------- People (made up) ----------
export interface Person { name: string; initials: string; role: string; department: string; approver: string; active: boolean; lastSignIn: string; login: string }
export const PEOPLE: Person[] = [
  ["Maya Kim", "mkim", "Engineer", "Engineering", "Beth Jordan", true, "Today 7:58"],
  ["Dev Patel", "dpatel", "Engineer", "Engineering", "Beth Jordan", true, "Today 8:10"],
  ["Sam Lee", "slee", "Engineer", "Engineering", "Beth Jordan", true, "Yesterday"],
  ["Ana Ruiz", "aruiz", "Engineer", "Engineering", "Beth Jordan", true, "Today 7:41"],
  ["Tom Webb", "twebb", "Engineer", "Engineering", "Vince Romero", true, "Nov 30"],
  ["Beth Jordan", "bjordan", "Manager", "Engineering", "Vince Romero", true, "Today 6:55"],
  ["Vince Romero", "vromero", "Manager", "Engineering", "Helen Lowe", true, "Today 7:02"],
  ["Helen Lowe", "hlowe", "Leadership", "Leadership", "—", true, "Dec 1"],
  ["Kara Bell", "kbell", "Billing", "Finance", "Helen Lowe", true, "Today 9:15"],
  ["Jon Mercer", "jmercer", "Super user", "Engineering", "Vince Romero", true, "Today 8:30"],
  ["Joe Ortiz", "jortiz", "Engineer", "Operations", "Rita Chen", true, "Today 6:12"],
  ["Pat Ng", "png", "Engineer", "Operations", "Rita Chen", false, "Sep 18"],
].map(([name, login, role, department, approver, active, lastSignIn]) => ({
  name: name as string, login: login as string, role: role as string, department: department as string, approver: approver as string,
  active: active as boolean, lastSignIn: lastSignIn as string, initials: (name as string).split(" ").map((x) => x[0]).join(""),
}));

// ---------- Timesheets ----------
export interface ApprovalPerson { name: string; state: TimesheetState; total: number; wo: number; oos: number; general: number; toCheck: number }
export const APPROVALS: ApprovalPerson[] = [
  ["Maya Kim", "Submitted", 24.5, 17, 2, 7.5, 2],
  ["Dev Patel", "Submitted", 24, 20, 0, 4, 0],
  ["Sam Lee", "Submitted", 26, 22, 0, 4, 1],
  ["Beth Jordan", "Submitted", 25, 18, 0, 7, 0],
  ["Ana Ruiz", "Sent back", 22, 16, 0, 6, 0],
  ["Tom Webb", "Draft", 14, 10, 0, 4, 0],
  ["Rita Chen", "Nothing logged", 0, 0, 0, 0, 0],
  ["Lee Park", "Approved", 24, 18, 1, 6, 0],
].map(([name, state, total, wo, oos, general, toCheck]) => ({ name, state, total, wo, oos, general, toCheck }) as ApprovalPerson);

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface TimeLine {
  task: string; sub: string; hours: (number | "" | "PTO" | "Hol")[]; oos?: boolean; note?: string; flagged?: boolean;
  notes?: string[]; cls?: string; customer?: string; site?: string;
}
export interface TimeGroup { wo: string; title: string; status?: string; holder?: Holder; lines: TimeLine[] }

/** This week for the engineer persona (Maya), week of Dec 1. Friday is PTO. */
export const MY_WEEK: TimeGroup[] = [
  { wo: "E260412", title: "Ridgeline Energy — Pad 14", status: "Modeling", holder: "Urban", lines: [
    { task: "Modeling", sub: "Equipment Model", hours: [4, 6, 2.5, "", "PTO", "", ""], notes: ["Compressor and cooler sources from the equipment list", "First run; NE receptors 3 dB over, trying barrier option B", ""] },
    { task: "Customer Communication", sub: "Information Request", oos: true, hours: [2, "", "", "", "PTO", "", ""] },
  ] },
  { wo: "E260398", title: "Mesa Midstream — CS-3", status: "Report Edits", holder: "Urban", lines: [
    { task: "Report", sub: "Post QC Edits", hours: ["", 2, 3, "", "PTO", "", ""], notes: ["", "QC comments 1–9; figure 3 legend", ""] },
  ] },
  { wo: "E260386", title: "Ridgeline Energy — Pad 11", status: "Cust: Prelim Approval", holder: "Customer", lines: [
    { task: "Customer Communication", sub: "Preliminary Results", hours: ["", 0.5, "", "", "PTO", "", ""] },
  ] },
  { wo: "General", title: "", lines: [
    { task: "Queue Meeting", sub: "", cls: "Engineering", hours: [0.5, 0.5, 0.5, "", "PTO", "", ""], notes: ["Morning call", "Morning call", ""] },
    { task: "Training Received", sub: "SoundPLAN", cls: "Engineering", hours: [1.5, "", 2.5, "", "PTO", "", ""], notes: ["Module 3, barriers", "", "Module 4, terrain import"] },
  ] },
];

/** Week under review in Approvals (week of Nov 23; Thu/Fri are holidays). */
export const REVIEW_WEEK: TimeGroup[] = [
  { wo: "E260412", title: "Ridgeline Energy — Pad 14", status: "Modeling", holder: "Urban", lines: [
    { task: "Modeling", sub: "Base Model", hours: [4, 4, 2.5, "Hol", "Hol", "", ""], note: "base model + NE receptors" },
  ] },
  { wo: "E260386", title: "Ridgeline Energy — Pad 11", status: "Cust: Prelim Approval", holder: "Customer", lines: [
    { task: "Modeling", sub: "Preliminary Results Draft", hours: [2, 1, "", "Hol", "Hol", "", ""] },
  ] },
  { wo: "E260398", title: "Mesa Midstream — CS-3", status: "Report Edits", holder: "Urban", lines: [
    { task: "Report", sub: "Draft", hours: [1.5, "", "", "Hol", "Hol", "", ""] },
  ] },
  { wo: "E260360", title: "Peak Gas Operating — Site 4", status: "Delivered", holder: "Billing", lines: [
    { task: "Report", sub: "Revision", hours: ["", "", 2, "Hol", "Hol", "", ""], oos: true, flagged: true, note: "customer asked for a second receptor" },
  ] },
  { wo: "General", title: "", lines: [
    { task: "Existing Customer Support", sub: "Non-billable Customer Interactions", hours: ["", 1.5, "", "Hol", "Hol", "", ""], flagged: true, note: "Ridgeline call" },
    { task: "Queue Meeting", sub: "—", hours: [0.5, 0.5, 0.5, "Hol", "Hol", "", ""], note: "morning call" },
    { task: "Company Administrative", sub: "Team Meetings", hours: ["", 2, "", "Hol", "Hol", "", ""], note: "all-hands" },
    { task: "Training Received", sub: "SoundPLAN", hours: ["", "", 2.5, "Hol", "Hol", "", ""], note: "module 4" },
  ] },
];

export const APPROVAL_CHECKS = [
  { text: "General 1.5 h “Ridgeline call” (Tue). Ridgeline Energy has open WOs E260412 and E260386.", action: "Move to WO…" },
  { text: "2 h on E260360, which is Delivered. Should this be a revision (REV 2)?", action: "Move to revision…" },
];

// ---------- Work order page detail (shown for whichever WO is open) ----------
export const FEED = [
  { initials: "MK", who: "Maya Kim", when: "Nov 30, 4:12 pm", text: "Waiting on wall heights from Ridgeline. Followed up by email.", system: false },
  { initials: "VR", who: "Vince Romero", when: "Nov 26", text: "Ambient E260413 deployed; pickup Monday.", system: false },
  { initials: "·", who: "System", when: "Nov 26", text: "Ready for Modeling → Modeling, by Maya Kim", system: true },
];

export type MilestoneState = "dated" | "notyet" | "didnot";
export const MILESTONES: { stage: string; name: string; date: string; how: string; who: string; state: MilestoneState; current?: boolean }[] = [
  ["Prelim", "Request received", "Nov 12", "on the day", "VR", "d"],
  ["", "Information review start", "Nov 13", "on the day", "MK", "d"],
  ["", "Information request sent", "—", "did not happen", "MK", "x"],
  ["Model", "Prelim info received", "Nov 20", "backdated", "MK", "d"],
  ["", "Information complete", "", "not yet", "", "u"],
  ["", "Modeling started", "Nov 26", "on the day", "MK", "d"],
  ["", "Model ready for QC", "", "", "", "u"],
  ["", "Model QC start", "", "", "", "u"],
  ["", "Model reviewed", "", "", "", "u"],
  ["Prelim res.", "Prelim results ready for QC", "", "", "", "u"],
  ["", "Prelim results QC start", "", "", "", "u"],
  ["", "Prelim results sent to customer", "", "", "", "u"],
  ["", "Prelim results approved", "", "", "", "u"],
  ["Report", "Report started", "", "", "", "u"],
  ["", "Report ready for QC", "", "", "", "u"],
  ["", "Report QC start", "", "", "", "u"],
  ["", "Report reviewed", "", "", "", "u"],
  ["", "Report sent to customer", "", "", "", "u"],
].map(([stage, name, date, how, who, s]) => ({
  stage, name, date, how, who, state: s === "d" ? "dated" : s === "x" ? "didnot" : "notyet", current: name === "Modeling started",
}));

export const WO_TIME: { date: string; person: string; task: string; sub: string; hours: number; state: TimesheetState }[] = [
  ["Dec 2", "Maya Kim", "Modeling", "Equipment Model", 2.5, "Draft"],
  ["Dec 1", "Maya Kim", "Modeling", "Equipment Model", 6, "Draft"],
  ["Nov 30", "Maya Kim", "Modeling", "Equipment Model", 4, "Draft"],
  ["Nov 30", "Maya Kim", "Customer Communication", "Information Request", 2, "Draft"],
  ["Nov 26", "Maya Kim", "Modeling", "Base Model", 6.5, "Submitted"],
  ["Nov 20", "Maya Kim", "Project Administrative", "Information Review", 4, "Approved"],
  ["Nov 13", "Maya Kim", "Project Administrative", "Job Setup", 3.5, "Approved"],
  ["Nov 13", "Vince Romero", "Customer Communication", "Project Kickoff", 1, "Approved"],
].map(([date, person, task, sub, hours, state]) => ({ date, person, task, sub, hours, state }) as never);

export const CHANGE_LOG = [
  ["Nov 26, 9:04", "Status: Ready for Modeling → Modeling", "Maya Kim", ""],
  ["Nov 26, 9:04", "Milestone “Prelim info received” dated Nov 20 (backdated)", "Maya Kim", "entered on Nov 26"],
  ["Nov 20, 2:15", "Status: Info Review → Ready for Modeling", "Maya Kim", "Skipped “Information request sent”: did not happen"],
  ["Nov 13, 8:30", "Assigned engineer: Maya Kim · QC: Beth Jordan", "Vince Romero", "Offered to start: yes"],
  ["Nov 13, 8:30", "Status: Request Received → Info Review", "Vince Romero", ""],
  ["Nov 12, 3:41", "Work order created", "Vince Romero", "AMB E260413 linked"],
].map(([when, what, who, note]) => ({ when, what, who, note }));

export const WO_HOURS_BY_TASK = [
  { task: "Modeling", hours: 19, pct: 60 },
  { task: "Project Administrative", hours: 7.5, pct: 24 },
  { task: "Customer Communication", hours: 5, pct: 16 },
];

// ---------- Home ----------
export const WHO_HAS_ROOM = [
  { name: "Maya Kim", jobs: "5", hours: 25.5, pct: 62 },
  { name: "Dev Patel", jobs: "4", hours: 24, pct: 55 },
  { name: "Sam Lee", jobs: "4", hours: 30, pct: 60 },
  { name: "Ana Ruiz", jobs: "2", hours: 12, pct: 30 },
  { name: "Beth Jordan", jobs: "QC 9", hours: 41, pct: 96 },
];

export const SCORECARD = [
  { label: "Delivered", value: "41", delta: "▲ 6 vs Q3", good: true, def: "Jobs reaching Delivered" },
  { label: "On time", value: "83%", delta: "▲ 4 pts", good: true, def: "Delivered on or before client due" },
  { label: "Median cycle time", value: "24 d", delta: "▼ 3 d (faster)", good: true, def: "Request received → Delivered" },
  { label: "Billable share", value: "61%", delta: "▼ 2 pts", good: false, def: "In-scope WO hours ÷ all hours logged" },
];

export const HT_BY_TYPE = [["NMP", 74], ["NIA", 61], ["SIG", 45], ["AMB", 38], ["CR", 29], ["CM", 12]] as const;

export const ON_FIRE = [
  { wo: "E260398", why: "due tomorrow" },
  { wo: "E260371", why: "21 d with customer" },
  { wo: "E260383", why: "15 d waiting for QC" },
];

/** Share of active jobs by holder, for "Where jobs wait". */
export const WHERE_JOBS_WAIT: { holder: Holder; pct: number }[] = [
  { holder: "Urban", pct: 38 }, { holder: "QC", pct: 14 }, { holder: "Customer", pct: 33 }, { holder: "Field", pct: 10 }, { holder: "Billing", pct: 5 },
];

// ---------- Admin ----------
export const DUPLICATES = [
  { a: "Mesa Midstream", an: "14 WOs", b: "Mesa Midstream LLC", bn: "2 WOs" },
  { a: "Sagebrush Midstream", an: "9 WOs", b: "Sage Brush Midstream", bn: "1 WO" },
];
export const CUSTOMERS = [
  ["Ridgeline Energy", "Oil & gas", 6, 18, "E260412 · Dec 2026"],
  ["Mesa Midstream", "Oil & gas", 5, 14, "EO260041 · Nov 2026"],
  ["Sagebrush Midstream", "Oil & gas", 4, 9, "E260405 · Nov 2026"],
  ["Cobalt Data Center", "Data centers", 2, 4, "E260416 · Dec 2026"],
  ["Juniper Basin Energy", "Oil & gas", 3, 7, "E260392 · Oct 2026"],
  ["Peak Gas Operating", "Oil & gas", 2, 5, "E260371 · Oct 2026"],
].map(([name, industry, sites, wos, last]) => ({ name, industry, sites, wos, last }) as { name: string; industry: string; sites: number; wos: number; last: string });
export const HOLIDAYS = [
  ["Nov 26, 2026", "Thanksgiving", true], ["Nov 27, 2026", "Day after Thanksgiving", true], ["Dec 24, 2026", "Christmas Eve", false],
  ["Dec 25, 2026", "Christmas Day", false], ["Jan 1, 2027", "New Year’s Day", false], ["May 31, 2027", "Memorial Day", false], ["Jul 5, 2027", "Independence Day (observed)", false],
].map(([date, name, past]) => ({ date, name, past }) as { date: string; name: string; past: boolean });
export const SETUP_TYPES = [
  ["AMB", "Prelim · Field · Report", 21, 18, 6], ["NMP", "Prelim · Model · Prelim results · Report", 19, 18, 5], ["NIA", "Prelim · Model · Prelim results · Report", 19, 18, 5],
  ["SIG", "Prelim · Field · Model · Report", 18, 19, 6], ["CM", "Prelim · Field", 11, 15, 5], ["CR", "Prelim · Field · Report", 21, 15, 6], ["Other", "Single list", 5, "—", 1],
].map(([code, stages, statuses, tasks, rules]) => ({ code, stages, statuses, tasks, rules }) as { code: string; stages: string; statuses: number; tasks: number | string; rules: number });
export const PICK_LISTS = [["Industries", 7], ["General tasks", 22], ["General classes", 7], ["Training categories", 15], ["Time-off types", 4], ["Hold reasons", 5]] as const;
export const SKIPPED_STATUSES = [["Waiting for Locations QC", "AMB", 62], ["In Locations QC", "AMB", 58], ["Waiting for Prelim QC", "NMP", 41], ["Waiting on Surface Permission", "AMB", 23], ["Info Review", "NMP", 12]] as const;
export const MISSING_FIELDS = [["E260401", "Customer contact", "asked by Ready for Modeling"], ["E260412", "Customer contact", "asked by Ready for Report"], ["E260390", "Monitors required", "asked by Deployed"], ["E260392", "Phase of operation", "asked by Writing Report"]] as const;
export const DATA_CHECKS = [["General time for a customer with an open WO", 3, true], ["Hours on Delivered WOs", 2, false], ["Working days with no hours and no time off", 4, true], ["Jobs not moved in 14 days", 4, false], ["Entries over 10 h in a day", 1, false]] as const;
export const AUDIT = [
  ["Dec 2, 8:41", "Jon Mercer", "Merged customer “Mesa Midstream Inc” into “Mesa Midstream”", "3 WOs re-pointed"],
  ["Dec 1, 4:10", "Jon Mercer", "Added company holiday Dec 24", "—"],
  ["Dec 1, 9:02", "Jon Mercer", "Role: Tom Webb", "Engineer → Engineer (approver Vince Romero)"],
  ["Nov 30, 3:30", "System", "Release 1.0 applied", "Status Map v1 · Tasks v1 · Needed-by rules v1"],
  ["Nov 28, 11:12", "Beth Jordan", "Reopened approved week: Sam Lee, Nov 16", "Approved → Submitted · “wrong WO on Tue”"],
].map(([when, who, change, detail]) => ({ when, who, change, detail }));

// ---------- Dashboards ----------
export const DASH = {
  htPerWo: [["E260386", "NMP · Ridgeline", 46], ["E260398", "AMB · Mesa", 41.5], ["E260383", "NMP · Cobalt", 38], ["E260392", "AMB · Juniper", 33], ["E260412", "NMP · Ridgeline", 28], ["E260405", "SIG · Sagebrush", 22]] as const,
  htByTask: [["E260386", 46, [40, 30, 15, 0, 15]], ["E260398", 41.5, [45, 25, 8, 15, 7]], ["E260383", 38, [70, 0, 10, 0, 20]], ["E260392", 33, [40, 30, 5, 20, 5]], ["E260412", 28, [68, 0, 18, 0, 14]]] as const,
  htTaskLegend: ["Modeling", "Report", "Project admin", "Customer comms", "Other"],
  heatCustomers: ["Ridgeline", "Mesa", "Sagebrush", "Cobalt"],
  heatByCustomer: [["NMP", [72, "", 81, 88]], ["NIA", ["", 58, 64, ""]], ["AMB 1–2", [31, 29, 34, ""]], ["AMB 3–4", [44, 40, "", 47]], ["AMB 5+", ["", 58, "", ""]], ["CR", ["", 26, 31, ""]]] as const,
  heatTypes: ["AMB", "NMP", "NIA", "SIG"],
  heatByPerson: [["Maya Kim", [36, 70, "", ""]], ["Dev Patel", [39, 78, "", 44]], ["Sam Lee", [34, "", 62, 48]], ["Ana Ruiz", [41, "", "", ""]], ["Beth Jordan", ["", 66, 58, ""]]] as const,
  trainingReceived: [["Ana Ruiz", 22, "SoundPLAN · Noise Regulations"], ["Maya Kim", 14, "SoundPLAN"], ["Tom Webb", 12, "Field Work · Asset Panda"], ["Sam Lee", 6, "SIG Calibration"], ["Dev Patel", 3, "Reports"]] as const,
  trainingGiven: [["Beth Jordan", 26, "SoundPLAN · Reports"], ["Vince Romero", 11, "Engineering Processes"], ["Dev Patel", 4, "SIG Data Processing"]] as const,
  avgWeek: [["Beth Jordan", 43.5], ["Sam Lee", 41], ["Maya Kim", 39.5], ["Dev Patel", 38], ["Ana Ruiz", 36], ["Tom Webb", 34]] as const,
  timeSplit: [["Maya Kim", [66, 6, 20, 8]], ["Dev Patel", [74, 2, 20, 4]], ["Sam Lee", [70, 0, 24, 6]], ["Ana Ruiz", [52, 0, 26, 22]], ["Beth Jordan", [48, 0, 38, 14]], ["Tom Webb", [40, 0, 30, 30]]] as const,
  timeSplitLegend: ["WO in scope", "WO out of scope", "General", "Training"],
  catalog: [
    ["Human Time per work order", "By type, customer and site", "ON THIS DASHBOARD", true],
    ["Avg cycle time by WO type", "Request received → Delivered, calendar days", "", false],
    ["Jobs in each status", "Today, grouped by holder", "", false],
    ["QC round-trips by reviewer", "Returns per QC loop", "MANAGERS", false],
    ["Delivered → invoiced", "Days from Delivered to first invoice row", "", false],
    ["Weeks of backlog", "Expected hours left ÷ weekly capacity", "MANAGERS", false],
  ] as const,
};
