import type { ScreenOption } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { PageHeader } from "@/ui";

function Placeholder() {
  return (
    <Page>
      <PageHeader title="Home" meta="being built" />
    </Page>
  );
}

export const homeOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Placeholder }];
