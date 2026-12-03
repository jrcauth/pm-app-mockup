// One place maps a holder or timesheet state to its colours (Bible §02, build rules).
// In the app the holder comes from the status data in the database, never from the status name.

export type Holder = "Urban" | "QC" | "Customer" | "Field" | "Billing" | "None";
export type TimesheetState = "Draft" | "Submitted" | "Approved" | "Sent back" | "Nothing logged";

export interface Tone { fg: string; bg: string; dot?: string; border?: string }

const HOLDER: Record<Holder, Tone> = {
  Urban: { fg: "var(--holder-urban-fg)", bg: "var(--holder-urban-bg)" },
  QC: { fg: "var(--holder-qc-fg)", bg: "var(--holder-qc-bg)" },
  Customer: { fg: "var(--holder-customer-fg)", bg: "var(--holder-customer-bg)", dot: "var(--holder-customer-dot)" },
  Field: { fg: "var(--holder-field-fg)", bg: "var(--holder-field-bg)" },
  Billing: { fg: "var(--holder-billing-fg)", bg: "var(--holder-billing-bg)" },
  None: { fg: "var(--holder-none-fg)", bg: "var(--holder-none-bg)" },
};

export function holderTone(holder: Holder): Tone {
  return HOLDER[holder];
}

const TS: Record<TimesheetState, Tone> = {
  Draft: { fg: "var(--ts-draft-fg)", bg: "var(--ts-draft-bg)" },
  Submitted: { fg: "var(--ts-submitted-fg)", bg: "var(--ts-submitted-bg)" },
  Approved: { fg: "var(--ts-approved-fg)", bg: "var(--ts-approved-bg)" },
  "Sent back": { fg: "var(--ts-sentback-fg)", bg: "var(--ts-sentback-bg)" },
  "Nothing logged": { fg: "var(--text-muted)", bg: "transparent", border: "1px dashed var(--border-strong)" },
};

export function timesheetTone(state: TimesheetState): Tone {
  return TS[state];
}

/** Chart series, in order (Bible §02). */
export const CHART = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
