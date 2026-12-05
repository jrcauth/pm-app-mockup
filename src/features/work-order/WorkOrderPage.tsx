import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { WorkOrder } from "@/mock/data";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import {
  Button, EmptyState, Flag, SideTabs, TextArea, TimesheetPill, TypeTag, cx, holderTone, useToast, type TabItem,
} from "@/ui";
import {
  ambientFor, billingCommentFor, changeLogFor, roundsFor, hoursByTask, invoicesFor, milestonesFor, timeFor,
  type Invoice, type Milestone,
} from "./data";
import { NotesFeed } from "./NotesFeed";
import { CancelWODialog, StatusPicker } from "./StatusPicker";
import { NextSteps } from "./NextSteps";
import { useWorkOrder, type RankedWO } from "./store";
import { HoldMenu, InlineField, useCan, WOFacts } from "./Editors";
import { FIELDS, fieldValue, isLocked, neededBy, showsOn, useFieldEdits, type FieldDef } from "./fields";

type TabKey = "details" | "milestones" | "time" | "billing" | "log";
const TAB_KEYS: TabKey[] = ["details", "milestones", "time", "billing", "log"];
export const woPath = (id: string, tab?: TabKey) => `/wo/${encodeURIComponent(id)}${tab && tab !== "details" ? `/${tab}` : ""}`;
const fmtH = (n: number) => String(Math.round(n * 100) / 100);

// Work order page (README §3, D165, N54): header, then tabs down the left.
export function WorkOrderPage() {
  const { id, tab } = useParams();
  const nav = useNavigate();
  const persona = usePersona();
  const w = useWorkOrder(id);
  const back = persona.nav.includes("schedule") ? { label: "Schedule", to: "/schedule" } : { label: "Work orders", to: "/work-orders" };

  if (!w) {
    return (
      <Page className="px-6 py-5">
        <Link to={back.to} className="text-small font-semibold">← {back.label}</Link>
        <div className="mt-4 max-w-[560px]">
          <EmptyState title="Work order not found">No work order matches “{id}”. It may have been cancelled, or the number has a typo.</EmptyState>
        </div>
      </Page>
    );
  }

  const active: TabKey = TAB_KEYS.includes(tab as TabKey) ? (tab as TabKey) : "details";
  const milestones = milestonesFor(w);
  const time = timeFor(w);
  const invoices = invoicesFor(w);
  const tabs: TabItem<TabKey>[] = [
    { key: "details", label: "Details" },
    { key: "milestones", label: "Milestones", count: `${milestones.filter((m) => m.state !== "notyet").length}/${milestones.length}` },
    { key: "time", label: "Time", count: fmtH(time.reduce((s, e) => s + e.hours, 0)) },
    { key: "billing", label: "Billing", count: String(invoices.length) },
    { key: "log", label: "Change log" },
  ];

  return (
    <Page>
      <WOHeader w={w} back={back} />
      <div className="flex items-start">
        <div className="sticky top-0 flex-none self-start py-4 pl-6 pr-2.5">
          <SideTabs items={tabs} active={active} onChange={(k) => nav(woPath(w.wo, k))} />
        </div>
        <div className="min-w-0 flex-1 pb-8 pl-2 pr-6 pt-4">
          {active === "details" && <DetailsTab w={w} onOpenWO={(x) => nav(woPath(x))} />}
          {active === "milestones" && <MilestonesTab key={w.wo} w={w} rows={milestones} />}
          {active === "time" && <TimeTab w={w} />}
          {active === "billing" && <BillingTab key={w.wo} w={w} initial={invoices} />}
          {active === "log" && <LogTab w={w} />}
        </div>
      </div>
    </Page>
  );
}

// ---------- Header ----------
function WOHeader({ w, back }: { w: RankedWO; back: { label: string; to: string } }) {
  const toast = useToast();
  const [cancelling, setCancelling] = useState(false);
  const can = useCan();
  const e = useFieldEdits();
  const held = w.flag === "hold";
  const locked = isLocked(w);
  const canRevise = w.status === "Delivered" || w.status === "Closed";
  const missing = FIELDS.filter((f) => showsOn(f, w) && neededBy(w, f.key) && !fieldValue(w, f.key, e));
  return (
    <div className="flex flex-col gap-3 border-b border-line bg-surface px-6 py-3.5">
      {locked && (
        <div className="-mx-6 -mt-3.5 mb-0.5 border-b border-line bg-sunken px-6 py-1.5 text-small text-muted">
          This WO is {w.status.toLowerCase()}. It is read-only, apart from comments{w.status === "Closed" ? " and billing" : ""}. Reopen it to change anything else.
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        <Link to={back.to} className="text-small font-semibold">← {back.label}</Link>
        <span className="text-page text-ink">{w.wo}</span>
        <TypeTag type={w.type} />
        <span className="text-[17px] font-semibold text-ink">{w.customer} — {w.site}</span>
        {w.link && <Flag kind="linked">{w.link}</Flag>}
        {missing.map((f) => <Flag key={f.key} kind="missing">MISSING · {f.label.toLowerCase()}</Flag>)}
        {held && <Flag kind="hold">ON HOLD</Flag>}
        {w.flag === "rev" && <Flag kind="rev">REV 2</Flag>}
        <div className="flex-1" />
        {can.fields && !locked && <HoldMenu w={w} trigger={(t) => <Button size="sm" onClick={t}>{held ? "Take off hold" : "Put on hold"}</Button>} />}
        <Button
          size="sm"
          disabled={!canRevise}
          title={canRevise ? undefined : "Add a revision once the WO is Delivered"}
          onClick={() => toast.show(`Created ${w.wo.split(" ")[0]} R2 · in Unassigned`)}
        >
          Add revision
        </Button>
        <Button size="sm" variant="danger" onClick={() => setCancelling(true)}>Cancel WO…</Button>
      </div>
      <div className="flex flex-wrap items-center gap-[22px]">
        <div className="flex items-center gap-2">
          <StatusPicker w={w} />
          <NextSteps w={w} />
        </div>
        <WOFacts w={w} />
      </div>
      <CancelWODialog w={cancelling ? w : null} onClose={() => setCancelling(false)} />
    </div>
  );
}

// ---------- Details ----------
function DetailCard({ title, right, children, className }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("flex min-w-0 flex-col rounded-card border border-line bg-surface px-4 py-3.5", className)}>
      <div className="mb-1.5 flex items-baseline">
        <span className="text-label uppercase text-brand">{title}</span>
        {right && <span className="ml-auto">{right}</span>}
      </div>
      {children}
    </section>
  );
}

const capsLabel = "text-label uppercase tracking-[.06em] text-muted";

function DetailsTab({ w, onOpenWO }: { w: RankedWO; onOpenWO: (id: string) => void }) {
  const toast = useToast();
  const [recorded, setRecorded] = useState<Record<string, string>>({});
  const ms = milestonesFor(w);
  const info = ["Prelim info received", "Information complete"].map((n) => ms.find((m) => m.name === n)).filter((m): m is Milestone => !!m);
  const { ambient, forWo, needsAmbient } = ambientFor(w);
  const time = timeFor(w);
  const total = time.reduce((s, e) => s + e.hours, 0);
  const approved = time.filter((e) => e.state === "Approved").reduce((s, e) => s + e.hours, 0);
  const invoices = invoicesFor(w);
  const comment = billingCommentFor(w);

  return (
    <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))" }}>
      <div className="flex flex-col gap-4">
        <DetailCard title="Summary" className="gap-0.5">
          {FIELDS.filter((f) => f.group === "Job" && f.key !== "scope").map((f) => <FieldRow key={f.key} w={w} f={f} />)}
          <span className={cx(capsLabel, "mt-2")}>Scope</span>
          <FieldRow w={w} f={FIELDS.find((f) => f.key === "scope")!} bare />
        </DetailCard>
        {FIELDS.some((f) => f.group === "Field work" && showsOn(f, w)) && (
          <DetailCard title="Field work" className="gap-0.5">
            {FIELDS.filter((f) => f.group === "Field work" && showsOn(f, w)).map((f) => <FieldRow key={f.key} w={w} f={f} />)}
          </DetailCard>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <DetailCard title="Information + ambient" className="gap-2">
          {info.map((m) => {
            const date = recorded[m.name] ?? (m.state === "dated" ? `${m.date} · ${m.how}` : "");
            return (
              <div key={m.name} className="flex items-center gap-2">
                {date ? (
                  <span className="h-4 w-4 flex-none rounded-flag bg-brand text-center text-[11px] font-bold leading-4 text-white">✓</span>
                ) : (
                  <span className="h-4 w-4 flex-none rounded-flag border-[1.5px] border-line-strong" />
                )}
                <span className="flex-1 text-ink">{m.name}</span>
                {date ? (
                  <span className="text-small">{date}</span>
                ) : (
                  <button
                    onClick={() => { setRecorded({ ...recorded, [m.name]: "Dec 2 · on the day" }); toast.show(`Recorded “${m.name}” · Dec 2`); }}
                    className="text-small font-semibold text-brand hover:text-brand-dark"
                  >
                    Record date
                  </button>
                )}
              </div>
            );
          })}
          {(needsAmbient || forWo) && (
            <div className={cx("flex items-center gap-2", info.length > 0 && "border-t border-sunken pt-1.5")}>
              {forWo ? (
                <span className="flex-1 text-ink">Ambient for · <AmbientLink id={forWo.wo} onOpen={onOpenWO} /></span>
              ) : ambient ? (
                <>
                  <span className="flex-1 text-ink">Ambient needed · <AmbientLink id={ambient.wo} onOpen={onOpenWO} /></span>
                  <HolderChip w={ambient} />
                </>
              ) : (
                <>
                  <span className="flex-1 text-ink">Ambient needed · <span className="text-muted">none linked</span></span>
                  <button onClick={() => toast.show(`Linking an ambient WO is not in the mock-up yet`)} className="text-small font-semibold text-brand">Link AMB</button>
                </>
              )}
            </div>
          )}
          {!info.length && !needsAmbient && !forWo && <span className="text-muted">No information milestones for this type.</span>}
        </DetailCard>

        <DetailCard
          title="Hours"
          className="gap-2"
          right={<span className="font-bold text-ink">{fmtH(total)} h <span className="text-small font-normal text-muted">· {fmtH(approved)} approved</span></span>}
        >
          {time.length === 0 && <span className="text-muted">No time logged yet.</span>}
          {hoursByTask(time).map((h) => (
            <div key={h.task} className="grid grid-cols-[150px_minmax(0,1fr)_36px] items-center gap-2.5 text-small">
              <span className="truncate text-ink">{h.task}</span>
              <div className="h-2.5 rounded-r-[3px] bg-brand" style={{ width: `${h.pct}%` }} />
              <span className="text-right text-ink">{fmtH(h.hours)}</span>
            </div>
          ))}
          <div className="mt-1 flex items-center gap-2.5 rounded-input bg-sunken px-2.5 py-2 text-small">
            <b className="text-ink">Billing</b>
            <span>{invoices.length ? invoices.map((i) => `#${i.no} · ${i.date.replace(", 2026", "")}`).join(", ") : "No invoices yet"}</span>
            {comment && <span className="ml-auto truncate text-muted" title={comment}>“{comment.split(". ")[0].replace(/\.$/, "")}.”</span>}
          </div>
        </DetailCard>

        <DetailCard title="Notes" className="gap-2.5">
          <NotesFeed w={w} />
        </DetailCard>
      </div>
    </div>
  );
}

/** One field on the Details tab: label, then the value, edited in place where the rules allow (D178, D179). */
function FieldRow({ w, f, bare }: { w: RankedWO; f: FieldDef; bare?: boolean }) {
  const can = useCan();
  const e = useFieldEdits();
  const value = fieldValue(w, f.key, e);
  const readOnly =
    isLocked(w) ? `This WO is ${w.status.toLowerCase()}. Reopen it to change this.`
    : !can.fields ? "Engineers and managers edit this"
    : f.key === "type" && w.status !== "Request Received" ? "Set at Request Received. To change the type now, cancel this WO and create a new one."
    : false;
  const field = <InlineField w={w} k={f.key} value={value} readOnly={readOnly} lock={can.fields} needed={can.fields ? neededBy(w, f.key) : undefined} />;
  if (bare) return <div className="leading-normal">{field}</div>;
  return (
    <div className="grid grid-cols-[150px_minmax(0,1fr)] items-baseline border-b border-sunken py-[5px]">
      <span className={capsLabel}>{f.label}</span>
      {field}
    </div>
  );
}

function AmbientLink({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  return <button onClick={() => onOpen(id)} className="font-bold text-brand hover:text-brand-dark">{id}</button>;
}

function HolderChip({ w }: { w: WorkOrder }) {
  const t = holderTone(w.holder);
  return (
    <span style={{ background: t.bg, color: t.fg }} className="inline-flex h-5 flex-none items-center whitespace-nowrap rounded-full px-2 text-[11px] font-semibold">
      {w.status} · {w.days} d
    </span>
  );
}

// ---------- Milestones ----------
const MS_COLS = "grid-cols-[90px_16px_minmax(0,1fr)_110px_130px_70px]";

function MilestonesTab({ w, rows }: { w: RankedWO; rows: Milestone[] }) {
  const me = usePersona();
  const toast = useToast();
  const [recorded, setRecorded] = useState<Record<string, true>>({});
  return (
    <div className="max-w-[900px] overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex items-center border-b border-line px-4 py-3">
        <b className="text-section text-ink">Milestones · {w.type}</b>
        <span className="ml-auto text-small text-muted">Record in any order. Status stamps them automatically.</span>
      </div>
      {rows.map((m) => {
        const r = recorded[m.name];
        const state = r ? "dated" : m.state;
        const dot =
          state === "dated" ? { background: "var(--usg-green)" }
          : state === "didnot" ? { border: "1.5px dashed var(--chart-5)" }
          : { border: "1.5px solid var(--border-strong)" };
        return (
          <div key={m.name} className={cx("group grid min-h-[34px] items-center gap-2.5 border-b border-sunken px-4 last:border-b-0", MS_COLS, m.current ? "bg-selected" : "bg-surface")}>
            <span className={capsLabel}>{m.stage}</span>
            <i className="h-2.5 w-2.5 rounded-full" style={dot} />
            <span className={cx(state === "dated" ? "text-ink" : "text-muted", state === "didnot" && "line-through")}>{m.name}</span>
            <span className="text-ink">{r ? "Dec 2" : m.date}</span>
            <span className="text-small">
              {r ? "on the day" : m.how}
              {state === "notyet" && (
                <button
                  onClick={() => { setRecorded({ ...recorded, [m.name]: true }); toast.show(`Recorded “${m.name}” · Dec 2`, () => setRecorded((x) => { const n = { ...x }; delete n[m.name]; return n; })); }}
                  className={cx("font-semibold text-brand group-hover:visible", "invisible", m.how && "ml-1.5")}
                >
                  Record date
                </button>
              )}
            </span>
            <span className="text-small text-muted">{r ? me.initials : m.who}</span>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Time ----------
const TIME_COLS = "grid-cols-[90px_110px_minmax(0,1fr)_minmax(0,1fr)_60px_100px]";
const headRow = "grid h-8 items-center gap-2.5 border-b border-line bg-sunken px-4 text-label uppercase tracking-[.06em] text-muted";

function TimeTab({ w }: { w: RankedWO }) {
  const rows = timeFor(w);
  if (!rows.length) return <div className="max-w-[960px]"><EmptyState title="No time on this WO yet">Hours show here once someone logs time against {w.wo}.</EmptyState></div>;
  return (
    <div className="max-w-[960px] overflow-hidden rounded-card border border-line bg-surface">
      <div className={cx(headRow, TIME_COLS)}>
        <span>Date</span><span>Person</span><span>Task</span><span>Sub-task</span><span className="text-right">Hours</span><span>State</span>
      </div>
      {rows.map((e, i) => (
        <div key={i} className={cx("grid min-h-[34px] items-center gap-2.5 border-b border-sunken px-4 text-ink last:border-b-0", TIME_COLS)}>
          <span>{e.date}</span>
          <span className="truncate">{e.person}</span>
          <span className="truncate">{e.task}</span>
          <span className="truncate">{e.sub}</span>
          <b className="text-right">{fmtH(e.hours)}</b>
          <span className="justify-self-start"><TimesheetPill state={e.state} /></span>
        </div>
      ))}
    </div>
  );
}

// ---------- Billing ----------
const INV_COLS = "grid-cols-[150px_minmax(0,1fr)_140px_28px]";
type InvRow = Invoice & { draft?: boolean };

function BillingTab({ w, initial }: { w: RankedWO; initial: Invoice[] }) {
  const me = usePersona();
  const can = useCan();
  const toast = useToast();
  const [rows, setRows] = useState<InvRow[]>(initial);
  const [comment, setComment] = useState(billingCommentFor(w));
  const delivered = w.status === "Delivered";
  const edit = (i: number, patch: Partial<InvRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const input = "h-7 w-full rounded-input border border-line-strong bg-surface px-2 text-body text-ink focus:border-[1.5px] focus:border-brand focus:outline-none";
  return (
    <div className="flex max-w-[760px] flex-col gap-4">
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        <div className="flex items-center border-b border-line px-4 py-3">
          <b className="text-section text-ink">Invoices</b>
          {can.invoices ? (
            <Button
              size="sm"
              variant="secondary"
              className="ml-auto"
              onClick={() => setRows([...rows, { date: "", no: "", by: me.name, draft: true }])}
            >
              + Add invoice row
            </Button>
          ) : <span className="ml-auto text-small text-muted">Billing adds invoice rows</span>}
        </div>
        {rows.length === 0 ? (
          <div className="px-4 py-7 text-center text-muted">No invoices yet.{can.invoices && " Add a row with the date sent and the invoice #."}</div>
        ) : (
          <>
            <div className={cx(headRow, INV_COLS)}>
              <span>Date sent</span><span>Invoice #</span><span>Added by</span><span />
            </div>
            {rows.map((r, i) => (
              <div key={i} className={cx("grid min-h-[38px] items-center gap-2.5 border-b border-sunken px-4 py-1 text-ink last:border-b-0", INV_COLS)}>
                {r.draft ? (
                  <>
                    <input type="date" aria-label="Date sent" value={r.date} onChange={(e) => edit(i, { date: e.target.value })} className={input} autoFocus={!r.date && !r.no} />
                    <input aria-label="Invoice #" placeholder="4472" value={r.no} onChange={(e) => edit(i, { no: e.target.value })} className={cx(input, "max-w-[160px]")} />
                  </>
                ) : (
                  <>
                    <span>{r.date}</span>
                    <b>#{r.no}</b>
                  </>
                )}
                <span className="text-small text-muted">{r.by}</span>
                {r.draft ? (
                  <button aria-label="Remove row" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="h-6 w-6 rounded-full text-muted hover:bg-mist">✕</button>
                ) : <span />}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3.5">
        <span className="label-caps">Billing comment</span>
        {can.billingComment ? (
          <TextArea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything billing should know: what gates an invoice, what to bill if the job stops early." />
        ) : <span className={comment ? "text-ink" : "text-muted"}>{comment || "None"}</span>}
      </div>

      {can.close && (
        <div className="flex items-center gap-3">
          <Button variant="primary" disabled={!delivered} onClick={() => toast.show(`Closed ${w.wo}`)}>Close WO</Button>
          <span className="text-small text-muted">Billing closes a WO by hand once it's Delivered.</span>
        </div>
      )}
    </div>
  );
}

// ---------- Change log ----------
const LOG_COLS = "grid-cols-[130px_minmax(0,1fr)_110px_minmax(0,1fr)]";

function LogTab({ w }: { w: RankedWO }) {
  const rounds = roundsFor(w);
  return (
    <div className="flex max-w-[960px] flex-col gap-3">
    {rounds.length > 0 && (
      // N85: the back-and-forth at a glance, one card per loop. The full history is below.
      <div className="flex flex-wrap gap-2.5">
        {rounds.map((r) => {
          const t = holderTone(r.holder);
          return (
            <div key={r.title} className="flex items-center gap-2.5 rounded-card border border-line bg-surface px-3.5 py-2.5">
              <i className="h-2 w-2 flex-none rounded-full" style={{ background: t.dot ?? t.fg }} />
              <b className="text-ink">{r.title}</b>
              <span className="text-small text-muted">{r.rounds} {r.rounds === 1 ? "round" : "rounds"} · {r.days} days</span>
            </div>
          );
        })}
      </div>
    )}
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <div className={cx(headRow, LOG_COLS)}>
        <span>When</span><span>Change</span><span>Who</span><span>Note</span>
      </div>
      {changeLogFor(w).map((e, i) => (
        <div key={i} className={cx("grid min-h-[34px] items-center gap-2.5 border-b border-sunken px-4 py-1 last:border-b-0", LOG_COLS)}>
          <span>{e.when}</span>
          <span className="text-ink">{e.back && <span title="Sent back" className="mr-1 font-bold text-slate">↩</span>}{e.what}</span>
          <span>{e.who}</span>
          <span className="text-small text-muted">{e.note}</span>
        </div>
      ))}
      <div className="px-4 py-2.5 text-small text-muted">Append-only. Nothing here can be edited or removed. ↩ marks a move back.</div>
    </div>
    </div>
  );
}
