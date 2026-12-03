import type { ScreenOption } from "@/app/mockup";
import { ScheduleList } from "./ScheduleList";

// Schedule review (2026-12-02): the views are features of the page (Morning call, By engineer, Plates, Waiting on,
// My queue, Due soon, Stuck, plus saved views). Look decided: B, spreadsheet grid, and the page scrolls like a
// sheet with the header row frozen (D170). The Work orders register uses the same table.
function Schedule() { return <ScheduleList />; }
function Register() { return <ScheduleList register />; }

export const scheduleOptions: ScreenOption[] = [
  { id: "B", label: "Spreadsheet grid", note: "Decided (D170): cell borders, 28 px rows, striped; the page scrolls, header frozen", Component: Schedule },
];
export const registerOptions: ScreenOption[] = [{ id: "A", label: "Spreadsheet grid", Component: Register }];
