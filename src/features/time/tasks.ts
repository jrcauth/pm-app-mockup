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
