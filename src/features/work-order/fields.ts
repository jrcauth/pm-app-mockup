// Every WO field a person fills, in one place: its label, where it shows, how it's edited, and its value.
// Used by the WO page (edit in place), the preview panel and the Schedule's Columns menu (D178–D180, N72–N75).
// Customer, site, type, engineer, QC, due and hold live on the WorkOrder itself (patchWO); the rest are kept
// here, in memory, like the other mock-up edits.
import { useSyncExternalStore } from "react";
import { CUSTOMERS, WO_TYPES, type WorkOrder, type WoType } from "@/mock/data";
import { daysAgo, milestonesFor, missingFor, scopeFor, TODAY } from "./data";
import { patchWO } from "./store";

export type FieldKey =
  | "type" | "customer" | "site" | "industry" | "phase" | "contact" | "scope" | "created"
  | "monitors" | "plannedDeploy" | "studyLength" | "actualDeploy" | "actualPickup" | "daysDeployed"
  | "holdReason";
export type FieldGroup = "Job" | "Field work";
export type FieldKind = "text" | "longtext" | "number" | "date" | "pick" | "multi" | "auto";

export interface FieldDef {
  key: FieldKey;
  label: string;
  group: FieldGroup;
  kind: FieldKind;
  /** WO types the field shows on; all when left out. */
  types?: WoType[];
  options?: string[];
  /** Short note shown on hover, e.g. why it can't be edited. */
  note?: string;
}

const FIELD_TYPES: WoType[] = ["AMB", "SIG", "CM", "CR"];
export const HOLD_REASONS = ["Waiting on customer", "Waiting on another WO", "Equipment not on site", "Priority", "Other"];
export const INDUSTRIES = ["Oil & gas", "Data centers", "Compressor station", "Snow tubing hill"];
export const PHASES = ["Drilling", "Completion", "Production", "N/A"];

export const FIELDS: FieldDef[] = [
  { key: "type", label: "WO type", group: "Job", kind: "pick", options: WO_TYPES },
  { key: "customer", label: "Customer", group: "Job", kind: "text" },
  { key: "site", label: "Site", group: "Job", kind: "text" },
  { key: "industry", label: "Industry", group: "Job", kind: "pick", options: INDUSTRIES },
  { key: "phase", label: "Phase of operation", group: "Job", kind: "multi", options: PHASES },
  { key: "contact", label: "Customer contact", group: "Job", kind: "text" },
  { key: "created", label: "Date created", group: "Job", kind: "auto", note: "Set when the WO is created" },
  { key: "scope", label: "Scope description", group: "Job", kind: "longtext" },
  { key: "monitors", label: "Monitors required", group: "Field work", kind: "number", types: ["AMB", "CM", "CR"] },
  { key: "plannedDeploy", label: "Planned deploy", group: "Field work", kind: "date", types: FIELD_TYPES },
  { key: "studyLength", label: "Study length", group: "Field work", kind: "text", types: ["AMB", "CR"] },
  { key: "actualDeploy", label: "Actual deploy", group: "Field work", kind: "date", types: FIELD_TYPES, note: "First typed in the status change box; correct it here" },
  { key: "actualPickup", label: "Actual pickup", group: "Field work", kind: "date", types: FIELD_TYPES, note: "First typed in the status change box; correct it here" },
  { key: "daysDeployed", label: "Days deployed", group: "Field work", kind: "auto", types: FIELD_TYPES, note: "Pickup minus deploy" },
];
export const fieldDef = (k: FieldKey) => FIELDS.find((f) => f.key === k)!;
export const showsOn = (f: FieldDef, w: WorkOrder) => !f.types || f.types.includes(w.type);

/** Missing-field names in the sample data, mapped to fields. */
const MISSING_KEY: Record<string, FieldKey> = { "Customer contact": "contact", "Monitors required": "monitors", "Phase of operation": "phase" };

// ---------- Edits (in memory) ----------
type Edits = Record<string, Partial<Record<FieldKey, string>> | undefined>;
let edits: Edits = {};
const listeners = new Set<() => void>();
const emit = (next: Edits) => { edits = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useFieldEdits = () => useSyncExternalStore(subscribe, () => edits, () => edits);

/** Save one field; returns an undo function. Customer, site and type go onto the WO itself. */
export function setField(w: WorkOrder, key: FieldKey, value: string): () => void {
  if (key === "customer" || key === "site" || key === "type") return patchWO(w.wo, { [key]: value } as Partial<WorkOrder>);
  const prev = edits[w.wo];
  emit({ ...edits, [w.wo]: { ...prev, [key]: value } });
  return () => emit({ ...edits, [w.wo]: prev });
}

// ---------- Dates: the sample data writes "Dec 9"; date inputs want "2026-12-09" ----------
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Sample dates run Aug 2026 – Jun 2027. */
export function toDate(s: string): Date | null {
  const [m, d] = s.split(" ");
  const mi = MONTHS.indexOf(m);
  if (mi < 0 || !d) return null;
  return new Date(mi < 6 ? 2027 : 2026, mi, Number(d.replace(",", "")));
}
export const toISO = (s: string) => {
  const d = toDate(s);
  return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "";
};
export const fromISO = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return m ? `${MONTHS[m - 1]} ${d}` : "";
};
export const isPast = (s: string) => { const d = toDate(s); return !!d && d < TODAY; };

// ---------- Values ----------
const num = (w: WorkOrder) => Number(w.wo.replace(/\D/g, "").slice(-2)) || 7;
const PHASE_BY_TYPE: Record<string, string> = { AMB: "Production", NMP: "Drilling, Completion", NIA: "Drilling", SIG: "Production", CM: "Production", CR: "Production", Other: "N/A" };

function base(w: WorkOrder, key: FieldKey): string {
  const missing = missingFor(w).some((m) => MISSING_KEY[m.field] === key);
  if (missing) return "";
  const ms = milestonesFor(w);
  const msDate = (name: string) => ms.find((m) => m.name === name && m.state === "dated")?.date ?? "";
  switch (key) {
    case "type": return w.type;
    case "customer": return w.customer;
    case "site": return w.site;
    case "industry": return CUSTOMERS.find((c) => c.name === w.customer)?.industry ?? "Oil & gas";
    case "phase": return PHASE_BY_TYPE[w.type];
    case "contact": return "Site operations lead";
    case "scope": return scopeFor(w);
    case "created": return ms[0]?.date ?? "";
    case "monitors": return String(2 + (num(w) % 4));
    case "plannedDeploy": return msDate("Deploy scheduled") || (w.stages[1] === "upcoming" ? "Dec 14" : "");
    case "studyLength": return num(w) % 2 ? "7 days" : "48 hours";
    case "actualDeploy": return msDate("Deployed") || msDate("Monitors deployed") || (w.status === "Deployed" ? daysAgo(w.days) : "");
    case "actualPickup": return msDate("Picked up") || msDate("Monitors picked up");
    default: return "";
  }
}

/** The value of a field on a WO, with this session's edits applied. "" = empty. */
export function fieldValue(w: WorkOrder, key: FieldKey, e: Edits = edits): string {
  if (key === "customer" || key === "site" || key === "type") return base(w, key);
  if (key === "daysDeployed") {
    const a = toDate(fieldValue(w, "actualDeploy", e));
    const b = toDate(fieldValue(w, "actualPickup", e));
    return a && b ? String(Math.round((b.getTime() - a.getTime()) / 86400000)) : "";
  }
  const v = e[w.wo]?.[key];
  return v !== undefined ? v : base(w, key);
}

/** The status a missing field is needed by, if it is missing. */
export function neededBy(w: WorkOrder, key: FieldKey) {
  return missingFor(w).find((m) => MISSING_KEY[m.field] === key)?.neededBy;
}

/** Closed and cancelled WOs are read-only, apart from comments and billing (D179). */
export const isLocked = (w: WorkOrder) => w.status === "Closed" || w.status === "Cancelled";
