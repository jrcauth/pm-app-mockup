// Click a column heading to sort by it (like Excel): ↑, then ↓, then back to priority order.
import type { RankedWO } from "@/features/work-order/store";
import { personName } from "@/features/work-order/data";
import { fieldValue, toDate, type FieldKey } from "@/features/work-order/fields";
import { billingCommentOf, invoicesOf } from "@/features/work-order/billing";
import { BUCKETS, bucketOf, dueKey, parseSort, type ColKey, type SortKey } from "./model";

type Val = string | number;
const DATE_FIELDS = new Set(["created", "plannedDeploy", "actualDeploy", "actualPickup"]);
const NUM_FIELDS = new Set(["monitors", "daysDeployed"]);

/** The value a column sorts on. Empty values sort last whichever way. */
function valueOf(w: RankedWO, col: ColKey | "wo"): Val | null {
  switch (col) {
    case "wo": return w.wo;
    case "type": return w.type;
    case "cs": return `${w.customer} ${w.site}`.toLowerCase();
    case "eng": return w.eng ? personName(w.eng) : null;
    case "qc": return w.qc ? personName(w.qc) : null;
    case "stage": return Math.max(0, w.stages.indexOf("current"));
    // Status sorts in workflow order: by status group, then by name.
    case "status": return BUCKETS.findIndex((b) => b.key === bucketOf(w)) * 1000 + w.status.charCodeAt(0);
    case "days": return w.days;
    case "due": { const k = dueKey(w.due); return k === 9999 ? null : k; }
    case "next": return w.next || null;
    case "note": return w.note || null;
    case "hours": return w.hours;
    case "delivered": return w.status === "Delivered" || w.status === "Closed" ? toDate(w.due)?.getTime() ?? null : null;
    case "invoice": return invoicesOf(w)[0]?.no ?? null;
    case "invoiceDate": { const d = invoicesOf(w)[0]?.date; return d ? toDate(d)?.getTime() ?? null : null; }
    case "billingComment": return billingCommentOf(w).toLowerCase() || null;
    default: {
      const v = fieldValue(w, col as FieldKey);
      if (!v) return null;
      if (DATE_FIELDS.has(col)) return toDate(v)?.getTime() ?? null;
      if (NUM_FIELDS.has(col)) return Number(v);
      return v.toLowerCase();
    }
  }
}

export function sortRows(rows: RankedWO[], sort: SortKey): RankedWO[] {
  const { col, dir } = parseSort(sort);
  if (col === "priority") return rows;
  const sign = dir === "asc" ? 1 : -1;
  return rows
    .map((w, i) => ({ w, i, v: valueOf(w, col) }))
    .sort((a, b) => {
      if (a.v === null || b.v === null) return a.v === b.v ? a.i - b.i : a.v === null ? 1 : -1;
      const c = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : String(a.v).localeCompare(String(b.v));
      return c * sign || a.i - b.i;
    })
    .map((x) => x.w);
}

/** Next sort when a heading is clicked: ↑, ↓, then back to priority. */
export function nextSort(sort: SortKey, col: ColKey | "wo"): SortKey {
  const p = parseSort(sort);
  if (p.col !== col) return `${col}:asc`;
  return p.dir === "asc" ? `${col}:desc` : "priority";
}
