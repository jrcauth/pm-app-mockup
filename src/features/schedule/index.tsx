import type { ScreenOption } from "@/app/mockup";
import { ScheduleList } from "./ScheduleList";

// Schedule review (2026-12-02): the views are features of the page (Morning call, By engineer, Waiting on,
// My queue, Due soon, Stuck, plus saved views). The options here are the look of the list.
function CleanRows() { return <ScheduleList look="clean" />; }
function SpreadsheetGrid() { return <ScheduleList look="grid" />; }
function Register() { return <ScheduleList register />; }

export const scheduleOptions: ScreenOption[] = [
  { id: "A", label: "Clean rows", note: "As handed off: row dividers only, 34 px rows", Component: CleanRows },
  { id: "B", label: "Spreadsheet grid", note: "Eng Sched feel: cell borders, 28 px rows, striped", Component: SpreadsheetGrid },
];
export const registerOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Register }];
