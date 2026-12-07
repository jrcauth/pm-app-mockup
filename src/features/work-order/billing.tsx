// Billing on the WO Log (D202): invoices and the billing comment are edited in the row, and a delivered job is
// closed there. Dates and invoice numbers only, no amounts (D63). Kept in memory, like the other mock-up edits.
import { useState, useSyncExternalStore } from "react";
import type { WorkOrder } from "@/mock/data";
import { Button, useToast } from "@/ui";
import { INVOICES, NEXT_INVOICE_NO, type Invoice } from "@/features/home/data";
import { billingCommentFor } from "./data";
import { FloatingMenu } from "./FloatingMenu";
import { patchWO } from "./store";
import { useCan } from "./Editors";

interface Billing { invoices: Record<string, Invoice[]>; comments: Record<string, string>; nextNo: number }
let state: Billing = { invoices: INVOICES, comments: {}, nextNo: NEXT_INVOICE_NO };
const listeners = new Set<() => void>();
const emit = (next: Billing) => { state = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useBilling = () => useSyncExternalStore(subscribe, () => state, () => state);

export const invoicesOf = (w: WorkOrder, b: Billing = state) => b.invoices[w.wo] ?? [];
/** The billing comment: this session's edit, the sample comment, or the note on a finished job. */
export const billingCommentOf = (w: WorkOrder, b: Billing = state) =>
  b.comments[w.wo] ?? (billingCommentFor(w) || (w.status === "Delivered" || w.status === "Closed" ? w.note : ""));

const input = "h-7 w-full rounded-input border border-line-strong bg-surface px-2 text-body text-ink focus:border-[1.5px] focus:border-brand focus:outline-none";

/** Billing comment, edited in the row by clicking it. */
export function BillingCommentCell({ w }: { w: WorkOrder }) {
  const b = useBilling();
  const can = useCan();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const text = billingCommentOf(w, b);
  if (!can.billingComment) return <span className="truncate text-small text-muted" title={text}>{text}</span>;
  if (editing) {
    const save = (v: string) => {
      setEditing(false);
      if (v.trim() === text) return;
      const prev = state;
      emit({ ...state, comments: { ...state.comments, [w.wo]: v.trim() } });
      toast.show(`Saved the billing comment on ${w.wo}`, () => emit(prev));
    };
    return (
      <input
        autoFocus
        defaultValue={text}
        onClick={(e) => e.stopPropagation()}
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") save((e.target as HTMLInputElement).value); if (e.key === "Escape") setEditing(false); }}
        className={`${input} !h-[22px]`}
      />
    );
  }
  return (
    <button type="button" title={text || "Add a billing comment"} onClick={(e) => { e.stopPropagation(); setEditing(true); }}
      className="h-[22px] w-full truncate rounded-[3px] px-0.5 text-left text-small text-muted hover:bg-surface hover:shadow-[inset_0_0_0_1px_var(--border-strong)]">
      {text || " "}
    </button>
  );
}

/** Last cell of a delivered row: add an invoice (date sent + number), then close the job. */
export function BillingRowActions({ w }: { w: WorkOrder }) {
  const b = useBilling();
  const can = useCan();
  const toast = useToast();
  const [draft, setDraft] = useState({ no: "", date: "Dec 2" });
  if (w.status !== "Delivered" || (!can.invoices && !can.close)) return null;
  const add = (close: () => void) => {
    const no = draft.no.trim() || String(b.nextNo);
    const prev = state;
    emit({ ...state, invoices: { ...state.invoices, [w.wo]: [...invoicesOf(w), { no, date: draft.date.trim() || "Dec 2" }] }, nextNo: state.nextNo + 1 });
    close();
    toast.show(`Added invoice #${no} to ${w.wo}`, () => emit(prev));
  };
  const link = "whitespace-nowrap rounded-full border border-brand bg-surface px-2 text-small font-semibold leading-5 text-brand hover:bg-brand-tint";
  return (
    <span className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {can.invoices && (
        <FloatingMenu align="right" width={250} trigger={(t) => <button type="button" onClick={(e) => { setDraft({ no: String(b.nextNo), date: "Dec 2" }); t(e); }} className={link}>+ Invoice</button>}>
          {(close) => (
            <div className="flex flex-col gap-2 p-3">
              <label className="flex flex-col gap-1"><span className="label-caps">Invoice #</span>
                <input autoFocus value={draft.no} onChange={(e) => setDraft({ ...draft, no: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") add(close); }} className={input} /></label>
              <label className="flex flex-col gap-1"><span className="label-caps">Date sent</span>
                <input value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") add(close); }} className={input} /></label>
              <Button variant="primary" size="sm" onClick={() => add(close)}>Add invoice</Button>
            </div>
          )}
        </FloatingMenu>
      )}
      {can.close && (
        <button type="button" className={link} title="Fully billed: close the work order"
          onClick={() => { const undo = patchWO(w.wo, { status: "Closed", holder: "None", next: "" }); toast.show(`Closed ${w.wo}`, undo); }}>
          Close
        </button>
      )}
    </span>
  );
}
