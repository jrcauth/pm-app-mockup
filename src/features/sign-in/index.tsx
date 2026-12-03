import type { ScreenOption } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { PageHeader } from "@/ui";

function Placeholder() {
  return (
    <Page>
      <PageHeader title="Sign in" meta="being built" />
    </Page>
  );
}

export const signInOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Placeholder }];
