import type { ScreenOption } from "@/app/mockup";
import { ScheduleList } from "./ScheduleList";

// Schedule and Work orders are the same table with different default views (README §2, N56/N57).
function Schedule() {
  return <ScheduleList />;
}

function Register() {
  return <ScheduleList register />;
}

export const scheduleOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Schedule }];
export const registerOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Register }];
