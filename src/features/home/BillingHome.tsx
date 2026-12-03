import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Dialog, Field, TextInput, TypeTag, useToast } from "@/ui";
import { customerSite, WORK_ORDERS, type WorkOrder } from "@/mock/data";
import { INVOICES, MEDIAN_DELIVERED_TO_INVOICED, NEXT_INVOICE_NO, type Invoice } from "./data";
import { FigureTile, Greeting, HomeBody } from "./parts";

const COLS = "grid grid-cols-[90px_44px_minmax(0,1.3fr)_90px_70px_minmax(0,1.6fr)_110px_200px] items-center gap-2.5 px-4";

/** Billing home: Delivered jobs wait here until billing closes them. Dates and invoice numbers only, no amounts (D63). */
export function BillingHome() {
  const nav = useNavigate();
  const toast = useToast();
  const [invoices, setInvoices] = useState<Record<string, Invoice[]>>(INVOICES);
  const [closed, setClosed] = useState<string[]>([]);
  const [adding, setAdding] = useState<WorkOrder | null>(null);
  const [nextNo, setNextNo] = useState(NEXT_INVOICE_NO);
  const [draft, setDraft] = useState({ no: "", date: "" });

  const rows = WORK_ORDERS.filter((w) => w.status === "Delivered" && !closed.includes(w.wo));
  const invoiced = rows.filter((w) => (invoices[w.wo] ?? []).length > 0);

  const startAdd = (w: WorkOrder) => { setDraft({ no: String(nextNo), date: "Dec 2" }); setAdding(w); };
  const addInvoice = () => {
    if (!adding || !draft.no.trim()) return;
    const w = adding;
    const before = invoices;
    setInvoices({ ...invoices, [w.wo]: [...(invoices[w.wo] ?? []), { no: draft.no.trim(), date: draft.date.trim() || "Dec 2" }] });
    setNextNo((n) => n + 1);
    setAdding(null);
    toast.show(`Added invoice #${draft.no.trim()} to ${w.wo}`, () => setInvoices(before));
  };
  const close = (w: WorkOrder) => {
    setClosed((c) => [...c, w.wo]);
    toast.show(`Closed ${w.wo}`, () => setClosed((c) => c.filter((x) => x !== w.wo)));
  };

  return (
    <HomeBody>
      <Greeting title="Billing queue" meta="Delivered jobs wait here until you close them" />

      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
        <FigureTile label="Delivered, not invoiced" value={rows.length - invoiced.length} />
        <FigureTile label="Invoiced, not closed" value={invoiced.length} />
        <FigureTile label="Median delivered → invoiced" value={MEDIAN_DELIVERED_TO_INVOICED} />
      </div>

      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <div className="min-w-[900px]">
          <div className={`${COLS} h-8 border-b border-line bg-sunken text-[11px] font-bold uppercase tracking-[.06em] text-muted`}>
            <span>WO</span>
            <span>Type</span>
            <span>Customer — site</span>
            <span>Delivered</span>
            <span className="text-right">Hours</span>
            <span>Billing comment</span>
            <span>Invoices</span>
            <span />
          </div>
          {rows.map((w) => {
            const inv = invoices[w.wo] ?? [];
            return (
              <div key={w.wo} className={`${COLS} min-h-[40px] border-b border-line-row py-1 text-ink last:border-b-0`}>
                <button type="button" onClick={() => nav(`/wo/${encodeURIComponent(w.wo)}`)} className="text-left font-bold text-brand hover:underline">
                  {w.wo}
                </button>
                <TypeTag type={w.type} />
                <span className="ellipsis">{customerSite(w)}</span>
                <span>{w.due}</span>
                <span className="num">{w.hours}</span>
                <span className="text-small text-body">{w.note || "—"}</span>
                <span className="flex flex-col text-small">
                  {inv.length ? inv.map((i) => <span key={i.no}>#{i.no} · {i.date}</span>) : "—"}
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="neutral" onClick={() => startAdd(w)}>+ Invoice</Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={inv.length === 0}
                    title={inv.length === 0 ? "Add an invoice row first" : undefined}
                    onClick={() => close(w)}
                  >
                    Close WO
                  </Button>
                </div>
              </div>
            );
          })}
          {rows.length === 0 && <div className="px-4 py-6 text-center text-muted">Nothing waiting. Every Delivered job is closed.</div>}
        </div>
      </div>
      <div className="text-small text-muted">
        No dollar amounts in the app. Each invoice row is the date sent + invoice #, which joins to QuickBooks on WO# outside the app.
      </div>

      <Dialog
        open={!!adding}
        onClose={() => setAdding(null)}
        title={`Add invoice · ${adding?.wo ?? ""}`}
        subtitle={adding && <span className="text-small text-muted">{customerSite(adding)}</span>}
        width={400}
        footer={
          <>
            <Button onClick={() => setAdding(null)}>Cancel</Button>
            <Button variant="primary" onClick={addInvoice} disabled={!draft.no.trim()}>Add invoice</Button>
          </>
        }
      >
        <Field label="Invoice #" required>
          <TextInput value={draft.no} onChange={(e) => setDraft({ ...draft, no: e.target.value })} autoFocus />
        </Field>
        <Field label="Date sent" required>
          <TextInput value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </Field>
        <span className="text-small text-muted">Date and number only. The amount stays in QuickBooks.</span>
      </Dialog>
    </HomeBody>
  );
}
