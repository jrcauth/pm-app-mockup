import type { ScreenOption } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { PageHeader } from "@/ui";

function Placeholder() {
  return (
    <Page>
      <PageHeader title="Dashboards" meta="being built" />
    </Page>
  );
}

export const dashboardOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Placeholder }];
