import type { WoType } from "@/mock/data";

// Task and Sub-task per WO type (PRD 04, approved list; Other per the draft proposal).
const TASKS: Record<WoType, [string, string[]][]> = {
  AMB: [
    ["Field Work", ["Field Prep", "Field Time"]],
    ["Customer Communication", ["Communications", "Project Kickoff"]],
    ["Data Processing", ["Audio File Processing", "Post QC Edits", "Data Processing QC"]],
    ["Project Administrative", ["Job Setup", "Information Review", "Internal Job Kickoff", "Monitor Location Selection", "Monitor Location QC"]],
    ["Report", ["Draft", "Post QC Edits", "Revision", "Report QC"]],
  ],
  NMP: [
    ["Customer Communication", ["Communications", "Information Request", "Preliminary Results", "Project Kickoff"]],
    ["Modeling", ["Base Model", "Equipment Model", "Mitigation Specification", "Post QC Edits", "Model QC", "Preliminary Results Draft", "Preliminary Results QC"]],
    ["Project Administrative", ["Job Setup", "Information Review", "Internal Job Kickoff"]],
    ["Report", ["Draft", "Post QC Edits", "Revision", "Report QC"]],
  ],
  NIA: [],
  SIG: [
    ["Field Work", ["Field Prep", "Field Time"]],
    ["Modeling", ["Calibration Model", "Generic Model", "Post QC Edits", "Model QC"]],
    ["Customer Communication", ["Communications", "Information Request", "Project Kickoff"]],
    ["Data Processing", ["PIX4D", "Fulcrum", "SWL Derivations"]],
    ["Project Administrative", ["Job Setup", "Information Review", "Internal Job Kickoff"]],
    ["Report", ["Draft", "Post QC Edits", "Report QC"]],
  ],
  CM: [
    ["Field Work", ["Field Prep", "Field Time"]],
    ["Customer Communication", ["Communications", "Information Request", "Project Kickoff"]],
    ["Data Processing", ["Audio File Processing", "Post QC Edits", "Data Processing QC"]],
    ["Project Administrative", ["Job Setup", "Information Review", "Internal Job Kickoff", "Monitor Location Selection", "Monitor Location QC"]],
  ],
  CR: [],
  Other: [["Other Work", ["Work", "QC", "Customer Communication", "Field Time", "Report"]]],
};
TASKS.NIA = TASKS.NMP;
TASKS.CR = [...TASKS.CM, ["Report", ["Draft", "Post QC Edits", "Report QC"]]];

/** The Task family that fits a WO's current status (N3). A sketch of the Status Map for sample data. */
export function fitTask(status = "") {
  const s = status.toLowerCase();
  if (/customer|cust:|permission/.test(s)) return "Customer Communication";
  if (/model|prelim results/.test(s)) return "Modeling";
  if (/report|edits/.test(s)) return "Report";
  if (/process/.test(s)) return "Data Processing";
  if (/scheduled|deployed|field/.test(s)) return "Field Work";
  return "Project Administrative";
}

export const taskKey = (task: string, sub: string) => `${task}·${sub}`;

export interface TaskRow { task: string; sub: string; fit: boolean }

/** Every Task · Sub-task for the type, the ones that fit the status first. */
export function taskRows(type: WoType, status: string): TaskRow[] {
  const fit = fitTask(status);
  const list = TASKS[type] ?? [];
  const ordered = [...list.filter(([t]) => t === fit), ...list.filter(([t]) => t !== fit)];
  return ordered.flatMap(([task, subs]) => subs.map((sub) => ({ task, sub, fit: task === fit })));
}

// ---------- General (non-WO) time (PRD 04 approved: General Time, Lists) ----------
/** Task · Sub-task in use, most used first. "" = no sub-task. */
export const GENERAL_TASKS: [string, string][] = [
  ["Company Administrative", ""], ["Queue Meeting", ""], ["Company Administrative", "Team Meetings"],
  ["Existing Customer Support", "Non-billable Customer Interactions"], ["Queue Management", ""], ["Existing Customer Support", ""],
  ["Quoting", ""], ["Product Development", ""], ["Training Administered", ""], ["Training Received", ""], ["Sales", ""],
  ["Existing Customer Support", "Recurring Customer Meetings"], ["Office Field Support", ""], ["Office Field Support", "Supporting Field Engineering"],
  ["Office Field Support", "Monitor Fleet Support"], ["Company Administrative", "Office Tasks"], ["Sales", "New Sales Support"],
  ["Research (Outside of Eng. Job)", ""], ["Business Development", ""], ["Company Administrative", "Time Tracker"], ["Legal", ""],
  ["Forecasting", ""], ["Research (Outside of Eng. Job)", "Automation"], ["Product Development", "Design"], ["Office Field Support", "Other"],
  ["Business Development", "Industry Events"], ["Office Field Support", "Wall Layouts for Ops"], ["Human Resources", ""],
  ["Office Field Support", "Monitor Fleet Support (Field)"], ["Billing", "Invoice Prep"], ["Human Resources", "Clerical"],
  ["Legal", "Outside Counsel"], ["Sales", "Inside Sales Support"], ["Company Administrative", "Team Building"],
  ["NPIQ Development", "Bugs/Troubleshooting"], ["Human Resources", "Onboarding"], ["Business Development", "Conferences"], ["Legal", "MSA"],
  ["Sales", "Lead Scoping"], ["NPIQ Development", "Administrative"], ["Billing", "Invoice Submittal"], ["NPIQ Development", ""],
  ["Company Administrative", "IT"], ["Business Development", "Event Planning"], ["Safety", "Manual Review"], ["Safety", "Training"],
  ["Billing", ""], ["Research (Outside of Eng. Job)", "Regulations"], ["Billing", "Invoice Review"], ["Safety", "Compliance"],
  ["Marketing", "SWAG"], ["Human Resources", "Employee Improvement"], ["Legal", "NDA"], ["Legal", "Patents"],
  ["Research (Outside of Eng. Job)", "White Papers"], ["Marketing", ""], ["Legal", "Supply Chain"], ["Billing", "AP"],
  ["NPIQ Development", "Spec Building"], ["Safety", ""],
];
/** The General Tasks under four headings, for the picker only (the Tasks and sub-tasks are the old tracker's). */
export const GENERAL_AREAS: [string, string[]][] = [
  ["Engineering support", ["Queue Meeting", "Queue Management", "Office Field Support", "Training Received", "Training Administered"]],
  ["Customers and sales", ["Existing Customer Support", "Quoting", "Sales", "Business Development", "Marketing"]],
  ["Development and research", ["Product Development", "NPIQ Development", "Research (Outside of Eng. Job)"]],
  ["Running the company", ["Company Administrative", "Billing", "Forecasting", "Human Resources", "Legal", "Safety"]],
];
export interface GeneralGroup { task: string; subs: string[]; bare: boolean }
/** Each heading's Tasks with their sub-tasks (A to Z); bare = the Task can be logged with no sub-task. */
export const generalTree = (): { area: string; groups: GeneralGroup[] }[] => {
  const placed = new Set(GENERAL_AREAS.flatMap(([, t]) => t));
  const rest = [...new Set(GENERAL_TASKS.map(([t]) => t))].filter((t) => !placed.has(t));
  return [...GENERAL_AREAS, ...(rest.length ? [["Other", rest] as [string, string[]]] : [])].map(([area, tasks]) => ({
    area,
    groups: tasks.map((task) => ({
      task,
      subs: GENERAL_TASKS.filter(([t, u]) => t === task && u).map(([, u]) => u).sort(),
      bare: GENERAL_TASKS.some(([t, u]) => t === task && !u),
    })),
  }));
};
export const GENERAL_CLASSES = ["Engineering", "General", "Permanent", "32'", "24'", "NPIQ", "Continuous Monitoring"];
export const TRAINING_CATEGORIES = [
  "Field Work/Responsibilities", "SvanNET/SvanPC++", "Other Data Processing", "SIG Data Processing", "SIG Calibration", "SoundPLAN",
  "Noise Regulations", "Standards/Literature", "Reports", "Onboarding", "Asset Panda", "Industrial Equipment",
  "Acoustics/Noise Fundamentals", "Engineering Processes", "Company Administrative",
];
/** Training Received / Administered take a training category (C4), kept in the sub-task slot. */
export const isTraining = (task: string) => task.startsWith("Training ");
/** Customer-facing General tasks: the customer box opens by default, and N63 checks for open WOs. */
export const isCustomerTask = (task: string) => /Customer Support|Sales|Quoting/.test(task);
