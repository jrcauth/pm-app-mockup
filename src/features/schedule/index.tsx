import type { ScreenOption } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { PageHeader } from "@/ui";

function Placeholder() {
  return (
    <Page>
      <PageHeader title="Schedule" meta="being built" />
    </Page>
  );
}

export const scheduleOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Placeholder }];
export const registerOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Placeholder }];
