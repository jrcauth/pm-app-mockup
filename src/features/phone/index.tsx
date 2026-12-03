import type { ScreenOption } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { PageHeader } from "@/ui";

function Placeholder() {
  return (
    <Page>
      <PageHeader title="Phone" meta="being built" />
    </Page>
  );
}

export const phoneOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Placeholder }];
