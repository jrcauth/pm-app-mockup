import type { ScreenOption } from "@/app/mockup";
import { ScheduleList } from "./ScheduleList";

// Schedule review. 2026-12-02: look B, the spreadsheet grid; the page scrolls like a sheet, header frozen (D170).
// 2026-12-04: compact only, Plates cut, Waiting on replaced by grouping by status, Due soon and Stuck are filters.
// One layout (D201): saved-view tabs with the filters, Group and Save as view under them. Options B and C are dropped.
function Tabs() { return <ScheduleList bar="tabs" />; }
function Register() { return <ScheduleList register />; }

export const scheduleOptions: ScreenOption[] = [{ id: "A", label: "Tabs", Component: Tabs }];
export const registerOptions: ScreenOption[] = [{ id: "A", label: "WO Log", Component: Register }];
