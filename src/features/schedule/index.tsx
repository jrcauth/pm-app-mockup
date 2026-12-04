import type { ScreenOption } from "@/app/mockup";
import { ScheduleList } from "./ScheduleList";

// Schedule review. 2026-12-02: look B, the spreadsheet grid; the page scrolls like a sheet, header frozen (D170).
// 2026-12-04: compact only, Plates cut, Waiting on replaced by grouping by status, Due soon and Stuck are filters.
// The options below differ only in the search-and-filter bar and how saved views are shown.
function Tabs() { return <ScheduleList bar="tabs" />; }
function Menu() { return <ScheduleList bar="menu" />; }
function Smart() { return <ScheduleList bar="smart" />; }
function Register() { return <ScheduleList register />; }

export const scheduleOptions: ScreenOption[] = [
  { id: "A", label: "Tabs + panel", note: "Tabs labelled SAVED VIEWS; Save as view sits with the filters; a change opens an unsaved \"(edited)\" tab; the Save box lists what it keeps.", Component: Tabs },
  { id: "B", label: "View menu", note: "One 'View: Morning call ▾' picker that lists each view with what it shows; a 'Find in this list' box beside the filters.", Component: Menu },
  { id: "C", label: "Smart bar", note: "Status strip with counts (All · Ready · In progress · QC · Customer · Field · Hold); one box for every filter: type 'maya', 'nmp', 'qc'.", Component: Smart },
];
export const registerOptions: ScreenOption[] = [{ id: "A", label: "Spreadsheet grid", Component: Register }];
