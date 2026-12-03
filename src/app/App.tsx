import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ToastProvider } from "@/ui";
import { MockupBar, MockupProvider, OptionsProvider, OptionSwitch, useShell } from "./mockup";
import { ActionsProvider } from "./actions";
import { AppShell } from "./Shell";
import { homeOptions } from "@/features/home";
import { scheduleOptions, registerOptions } from "@/features/schedule";
import { workOrderOptions } from "@/features/work-order";
import { timeOptions } from "@/features/time";
import { approvalsOptions } from "@/features/approvals";
import { dashboardOptions } from "@/features/dashboards";
import { adminOptions } from "@/features/admin";
import { signInOptions } from "@/features/sign-in";
import { phoneOptions } from "@/features/phone";

/** Under shell B, Schedule is a view of Work orders, so old /schedule links land there with the same view. */
function ScheduleRoute() {
  const shell = useShell();
  const { search } = useLocation();
  if (shell === "B") {
    const q = new URLSearchParams(search);
    if (!q.get("view")) q.set("view", "call");
    return <Navigate to={`/work-orders?${q}`} replace />;
  }
  return <OptionSwitch options={scheduleOptions} />;
}

// Every page goes through OptionSwitch so it can carry design options A, B, C during review.
export function App() {
  return (
    <HashRouter>
      <MockupProvider>
        <OptionsProvider>
          <ToastProvider>
            <ActionsProvider>
              <div className="flex h-full flex-col">
                <MockupBar />
                <Routes>
                  <Route element={<AppShell />}>
                    <Route index element={<OptionSwitch options={homeOptions} />} />
                    <Route path="schedule" element={<ScheduleRoute />} />
                    <Route path="work-orders" element={<OptionSwitch options={registerOptions} />} />
                    <Route path="wo/:id/:tab?" element={<OptionSwitch options={workOrderOptions} />} />
                    <Route path="time" element={<OptionSwitch options={timeOptions} />} />
                    <Route path="approvals" element={<OptionSwitch options={approvalsOptions} />} />
                    <Route path="dashboards/:tab?" element={<OptionSwitch options={dashboardOptions} />} />
                    <Route path="admin/:tab?" element={<OptionSwitch options={adminOptions} />} />
                  </Route>
                  <Route path="sign-in" element={<OptionSwitch options={signInOptions} />} />
                  <Route path="phone/:view?" element={<OptionSwitch options={phoneOptions} />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </div>
            </ActionsProvider>
          </ToastProvider>
        </OptionsProvider>
      </MockupProvider>
    </HashRouter>
  );
}
