import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ScreenOption } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { AUDIT, CUSTOMERS, DUPLICATES, HOLIDAYS, MISSING_FIELDS, PEOPLE, type Person } from "@/mock/data";
import { PageHeader, Tabs, type TabItem } from "@/ui";
import { GridRow, GridTable } from "./GridTable";
import { PeopleTab } from "./People";
import { CustomersTab, type Customer, type Dupe } from "./Customers";
import { HolidaysTab, type Holiday } from "./Holidays";
import { SetupTab } from "./Setup";
import { HealthTab } from "./Health";

// Admin (super user; README §9, E1–E4, N35).
type AdminKey = "users" | "cust" | "hol" | "setup" | "health" | "audit";
const KEYS: AdminKey[] = ["users", "cust", "hol", "setup", "health", "audit"];
const isKey = (k: string | undefined): k is AdminKey => KEYS.includes(k as AdminKey);

const AUDIT_COLS = "130px 120px minmax(0,1.4fr) minmax(0,1fr)";

function AuditTab() {
  return (
    <GridTable cols={AUDIT_COLS} minWidth={760} head={["When", "Who", "Change", "Before → after"]}>
      {AUDIT.map((e) => (
        <GridRow key={e.when + e.change} cols={AUDIT_COLS} className="py-1">
          <span>{e.when}</span>
          <span className="text-ink">{e.who}</span>
          <span className="text-ink">{e.change}</span>
          <span className="text-small text-muted">{e.detail}</span>
        </GridRow>
      ))}
    </GridTable>
  );
}

function Admin() {
  const params = useParams();
  const nav = useNavigate();
  const tab: AdminKey = isKey(params.tab) ? params.tab : "users";
  // State lives here so edits survive switching tabs and the tab counts stay live.
  const [people, setPeople] = useState<Person[]>(PEOPLE);
  const [dupes, setDupes] = useState<Dupe[]>([...DUPLICATES]);
  const [customers, setCustomers] = useState<Customer[]>(CUSTOMERS);
  const [holidays, setHolidays] = useState<Holiday[]>(HOLIDAYS);

  const items: TabItem<AdminKey>[] = [
    { key: "users", label: "People + roles", count: people.length },
    { key: "cust", label: "Customers + sites", count: dupes.length ? `${dupes.length} dupe${dupes.length > 1 ? "s" : ""}` : "" },
    { key: "hol", label: "Holidays" },
    { key: "setup", label: "Setup (read-only)" },
    { key: "health", label: "Data health", count: MISSING_FIELDS.length },
    { key: "audit", label: "Audit log" },
  ];

  return (
    <Page className="pb-8">
      <PageHeader
        title="Admin"
        meta="Statuses, tasks, fields and pick lists are locked setup. They change only in a release, and every change is logged."
      >
        <Tabs items={items} active={tab} onChange={(k) => nav(`/admin/${k}`)} />
        {tab === "users" && <PeopleTab people={people} setPeople={setPeople} />}
        {tab === "cust" && <CustomersTab dupes={dupes} setDupes={setDupes} customers={customers} setCustomers={setCustomers} />}
        {tab === "hol" && <HolidaysTab holidays={holidays} setHolidays={setHolidays} />}
        {tab === "setup" && <SetupTab />}
        {tab === "health" && <HealthTab />}
        {tab === "audit" && <AuditTab />}
      </PageHeader>
    </Page>
  );
}

export const adminOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Admin }];
