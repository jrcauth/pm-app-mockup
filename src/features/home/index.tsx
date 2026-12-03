import type { ScreenOption } from "@/app/mockup";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { EngineerHome } from "./EngineerHome";
import { TimeOnlyHome } from "./TimeOnlyHome";
import { ManagerHome } from "./ManagerHome";
import { LeadershipHome } from "./LeadershipHome";
import { BillingHome } from "./BillingHome";

// One home per role, first page after sign-in (D102, README "1. Home").
function Home() {
  const { key } = usePersona();
  return (
    <Page>
      {key === "engineer" ? <EngineerHome />
        : key === "timeonly" ? <TimeOnlyHome />
        : key === "manager" || key === "admin" ? <ManagerHome />
        : key === "leadership" ? <LeadershipHome />
        : <BillingHome />}
    </Page>
  );
}

export const homeOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Home }];
