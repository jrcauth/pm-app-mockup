import { useState } from "react";
import type { ScreenOption } from "@/app/mockup";
import { Page } from "@/app/Shell";
import {
  Button, Dialog, EmptyState, Field, MenuItem, PageHeader, TextArea, TimesheetPill, WheatCard, cx, useToast,
  type Holder, type TimesheetState,
} from "@/ui";
import { APPROVALS, DAYS } from "@/mock/data";
import { WeekGrid } from "@/features/time/WeekGrid";
import { WeekNav } from "@/features/time/WeekNav";
import { FloatingMenu } from "@/features/time/FloatingMenu";
import { availableHours, buckets, insertGroup, isGeneral, lineTotal, weekOf, type Week, type WeekLine } from "@/features/time/week";
import { buildWeek, checksFor } from "./reviewWeek";

// Week under review is Nov 23 (one before the current week in My time).
const REVIEW_OFFSET = -1;
const WHEN: Record<string, string> = {
  "Maya Kim": "submitted Sat 11/28", "Dev Patel": "submitted Mon 11/30", "Sam Lee": "submitted Sat 11/28",
  "Beth Jordan": "submitted Sun 11/29", "Ana Ruiz": "sent back Tue 12/1", "Tom Webb": "not submitted",
  "Rita Chen": "nothing logged", "Lee Park": "approved Mon 11/30",
};
const LEGEND: [string, string][] = [["Work orders", "var(--chart-1)"], ["Out of scope", "var(--chart-4)"], ["General", "var(--chart-5)"]];
const DAY_HEADS = DAYS;
const first = (name: string) => name.split(" ")[0];

interface Target { wo: string; title: string; status?: string; holder?: Holder }

function Approvals() {
  const toast = useToast();
  const [offset, setOffset] = useState(0);
  const [sel, setSel] = useState("Maya Kim");
  const [states, setStates] = useState<Record<string, TimesheetState>>(() => Object.fromEntries(APPROVALS.map((p) => [p.name, p.state])));
  const [weeks, setWeeks] = useState<Record<string, Week>>(() => Object.fromEntries(APPROVALS.map((p) => [p.name, buildWeek(p)])));
  const [reasons, setReasons] = useState<Record<string, string>>({ "Ana Ruiz": "Tue hours are on the wrong work order" });
  const [dialog, setDialog] = useState<{ mode: "send" | "reopen"; text: string } | null>(null);

  const isReviewWeek = offset === 0;
  const weekLabel = weekOf(REVIEW_OFFSET + offset);
  const inCount = APPROVALS.filter((p) => states[p.name] === "Submitted" || states[p.name] === "Approved").length;

  const week = weeks[sel];
  const state = states[sel];
  const b = buckets(week);
  const checks = checksFor(week);
  const canEdit = state === "Submitted";
  const startState = APPROVALS.find((p) => p.name === sel)?.state;
  const when = state === startState ? WHEN[sel]
    : state === "Approved" ? "approved today" : state === "Sent back" ? "sent back today" : state === "Submitted" ? "reopened today" : WHEN[sel];

  // ----- week edits (all with Undo) -----
  const editWeek = (text: string, fn: (w: Week) => Week) => {
    const prev = weeks[sel];
    const who = sel;
    setWeeks((ws) => ({ ...ws, [who]: fn(ws[who]) }));
    toast.show(text, () => setWeeks((ws) => ({ ...ws, [who]: prev })));
  };
  const patchLine = (gi: number, li: number, patch: Partial<WeekLine>) => (w: Week): Week => ({
    ...w,
    groups: w.groups.map((g, i) => (i !== gi ? g : { ...g, lines: g.lines.map((l, j) => (j !== li ? l : { ...l, ...patch })) })),
  });
  const moveLine = (gi: number, li: number, to: Target, patch: Partial<WeekLine> = {}) => {
    const l = week.groups[gi].lines[li];
    editWeek(`Moved ${lineTotal(l)} h to ${to.wo}`, (w) => {
      const line = { ...w.groups[gi].lines[li], flagged: false, ...patch };
      const groups = w.groups
        .map((g, i) => (i !== gi ? g : { ...g, lines: g.lines.filter((_, j) => j !== li) }))
        .filter((g) => g.lines.length);
      const hit = groups.findIndex((g) => g.wo === to.wo);
      if (hit >= 0) groups[hit] = { ...groups[hit], lines: [...groups[hit].lines, line] };
      else insertGroup(groups, { ...to, lines: [line] });
      return { ...w, groups };
    });
  };
  /** Where a line can move: the other open WOs on this week, plus General. */
  const targetsFor = (gi: number, near?: string): Target[] => {
    const wos = week.groups.filter((g, i) => i !== gi && !isGeneral(g) && g.status !== "Delivered");
    const close = near ? wos.filter((g) => g.title.startsWith(near)) : [];
    const list: Target[] = close.length ? close : wos;
    return isGeneral(week.groups[gi]) || close.length ? list : [...list, { wo: "General", title: "" }];
  };

  // ----- week state -----
  const nextSubmitted = (after: string, st: Record<string, TimesheetState>) => {
    const order = APPROVALS.map((p) => p.name);
    const i = order.indexOf(after);
    return [...order.slice(i + 1), ...order.slice(0, i)].find((n) => st[n] === "Submitted");
  };
  const approve = () => {
    const prevStates = states, prevSel = sel;
    const next = { ...states, [sel]: "Approved" as TimesheetState };
    setStates(next);
    const n = nextSubmitted(sel, next);
    if (n) setSel(n);
    toast.show(`Approved ${sel}'s ${weekLabel.toLowerCase()}`, () => { setStates(prevStates); setSel(prevSel); });
  };
  const confirmDialog = () => {
    if (!dialog) return;
    const prevStates = states, prevReasons = reasons, who = sel;
    const send = dialog.mode === "send";
    setStates({ ...states, [who]: send ? "Sent back" : "Submitted" });
    if (send) setReasons({ ...reasons, [who]: dialog.text.trim() });
    setDialog(null);
    toast.show(send ? `Sent ${who}'s week back` : `Reopened ${who}'s week`, () => { setStates(prevStates); setReasons(prevReasons); });
  };

  // ----- left list -----
  const list = (
    <aside className="flex w-[330px] flex-none flex-col overflow-auto border-r border-line bg-surface">
      <div className="flex flex-col gap-1 border-b border-line px-4 py-3.5">
        <div className="flex items-center gap-1.5">
          <WeekNav size={26} label={weekLabel} labelClass="px-1 text-section" onPrev={() => setOffset((o) => o - 1)} onNext={() => setOffset((o) => o + 1)} />
          {isReviewWeek && <span className="ml-auto whitespace-nowrap text-small text-muted">{inCount} of {APPROVALS.length} in</span>}
        </div>
        <span className="text-small text-muted">
          {isReviewWeek ? `Thanksgiving Thu–Fri · ${availableHours(week)} h available each` : "No company holidays · 40 h available each"}
        </span>
      </div>

      {isReviewWeek ? APPROVALS.map((p) => {
        const w = weeks[p.name];
        const pb = buckets(w);
        const n = checksFor(w).length;
        const t = pb.total || 1;
        const on = p.name === sel;
        return (
          <button
            key={p.name}
            type="button"
            onClick={() => setSel(p.name)}
            className={cx(
              "flex flex-col gap-[5px] border-b border-line-row px-4 py-2.5 text-left transition-colors",
              on ? "bg-selected shadow-[inset_3px_0_0_var(--usg-green)]" : "bg-surface hover:bg-mist",
            )}
          >
            <span className="flex w-full items-center gap-2">
              <b className="text-ink">{p.name}</b>
              <span className="ml-auto"><TimesheetPill state={states[p.name]} /></span>
            </span>
            <span className="flex h-1.5 w-full overflow-hidden rounded-[3px] bg-line-row">
              <i style={{ width: `${((pb.wo - pb.oos) / t) * 100}%`, background: "var(--chart-1)" }} />
              <i style={{ width: `${(pb.oos / t) * 100}%`, background: "var(--chart-4)" }} />
              <i style={{ width: `${(pb.general / t) * 100}%`, background: "var(--chart-5)" }} />
            </span>
            <span className="text-small text-muted">
              {pb.total} / {availableHours(w)} h · WO {pb.wo} · OOS {pb.oos} · General {pb.general}
              {n > 0 && <b className="text-danger"> · {n} to check</b>}
            </span>
          </button>
        );
      }) : (
        <div className="px-4 py-3.5 text-small text-muted">Sample data covers the week of Nov 23 only.</div>
      )}

      <div className="flex gap-3 px-4 py-2.5 text-[11px] text-muted">
        {LEGEND.map(([label, c]) => (
          <span key={label} className="flex items-center gap-[5px]">
            <i className="h-[9px] w-[9px] rounded-[2px]" style={{ background: c }} />
            {label}
          </span>
        ))}
      </div>
    </aside>
  );

  if (!isReviewWeek) {
    return (
      <div className="flex min-h-0 min-w-0 flex-1">
        {list}
        <Page className="px-6 py-6">
          <EmptyState title={weekLabel}>Sample data covers the week of Nov 23 only. Use › to go back to it.</EmptyState>
        </Page>
      </div>
    );
  }

  // ----- right side -----
  const nothing = state === "Nothing logged" || b.total === 0;
  const holidays = week.off.filter((o) => o === "Hol").length;
  const pto = week.off.filter((o) => o && o !== "Hol" && o !== "Remote").length;
  const offText = [holidays && `${holidays} company holiday${holidays > 1 ? "s" : ""}`, pto && `${pto} day${pto > 1 ? "s" : ""} PTO`].filter(Boolean).join(" · ") || "none";

  const neutral =
    state === "Submitted" ? <Button variant="neutral" onClick={() => setDialog({ mode: "send", text: "" })}>Send week back…</Button>
    : state === "Approved" ? <Button variant="neutral" onClick={() => setDialog({ mode: "reopen", text: "" })}>Reopen week…</Button>
    : state === "Sent back" ? null
    : <Button variant="neutral" onClick={() => toast.show(`Reminder sent to ${sel}`)}>Send a reminder</Button>;

  const lineActions = (l: WeekLine, gi: number, li: number) => {
    if (!canEdit) return <span />;
    const targets = targetsFor(gi);
    return (
      <span className="flex items-center justify-end gap-1 whitespace-nowrap text-small text-muted">
        <button
          type="button"
          onClick={() => editWeek(l.sentBack ? `Kept ${l.task}` : `Sent ${l.task} back to ${first(sel)}`, patchLine(gi, li, { sentBack: !l.sentBack }))}
          className={cx("hover:text-brand", l.sentBack && "font-semibold text-danger")}
        >
          {l.sentBack ? "↩ sent" : "↩ send"}
        </button>
        <span>·</span>
        <FloatingMenu align="right" trigger={(t) => <button type="button" onClick={t} className="hover:text-brand">⇄ move</button>}>
          {(close) => (
            <>
              {targets.map((to) => (
                <MenuItem key={to.wo} onClick={() => { close(); moveLine(gi, li, to, isGeneral(to) ? { oos: false } : {}); }}>
                  <b>{to.wo}</b> <span className="text-muted">{to.title}</span>
                </MenuItem>
              ))}
              {!targets.length && <MenuItem muted>No other open work orders</MenuItem>}
            </>
          )}
        </FloatingMenu>
      </span>
    );
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {list}
      <Page className="pb-8">
        <PageHeader
          title={sel}
          meta={
            <span className="inline-flex items-center gap-3">
              <TimesheetPill state={state} />
              <span className="text-body text-muted">{b.total} h · {when}</span>
            </span>
          }
          actions={
            <>
              {neutral}
              <Button
                variant="primary"
                onClick={approve}
                disabled={state !== "Submitted"}
                title={state === "Submitted" ? undefined : state === "Approved" ? "Already approved" : "Not submitted yet"}
              >
                Approve week
              </Button>
            </>
          }
        />
        <div className="flex flex-col gap-3 px-6 pt-3">
          <div className="text-small text-muted">
            Approving confirms the hours are coded to the right work order, task and bucket. Approved hours lock and start counting on dashboards.
          </div>

          {state === "Sent back" && reasons[sel] && (
            <WheatCard title="Sent back">
              <span>“{reasons[sel]}” · waiting for {first(sel)} to fix and resubmit.</span>
            </WheatCard>
          )}
          {state === "Draft" && <div className="text-small text-muted">Not submitted yet. These are draft hours.</div>}

          {checks.length > 0 && canEdit && (
            <WheatCard title={<span className="label-caps" style={{ color: "var(--holder-customer-fg)" }}>Check before approving · {checks.length}</span>}>
              <div className="flex flex-col gap-2">
                {checks.map((c) => {
                  const g = week.groups[c.gi];
                  const l = g.lines[c.li];
                  const near = l.note?.split(" ")[0];
                  return (
                    <div key={l.id} className="flex items-center gap-3">
                      <span className="flex-1 text-ink">{c.text}</span>
                      {c.general ? (
                        <FloatingMenu align="right" trigger={(t) => <Button size="sm" variant="secondary" onClick={t}>{c.action}</Button>}>
                          {(close) => (
                            <>
                              {targetsFor(c.gi, near).map((to) => (
                                <MenuItem key={to.wo} onClick={() => { close(); moveLine(c.gi, c.li, to); }}>
                                  <b>{to.wo}</b> <span className="text-muted">{to.title}</span>
                                </MenuItem>
                              ))}
                            </>
                          )}
                        </FloatingMenu>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => moveLine(c.gi, c.li, { wo: `${g.wo} R2`, title: g.title, status: "Request Received", holder: "Urban" }, { oos: false })}
                        >
                          {c.action}
                        </Button>
                      )}
                      <button type="button" className="text-small text-muted hover:text-brand" onClick={() => editWeek("Dismissed", patchLine(c.gi, c.li, { flagged: false }))}>
                        Dismiss
                      </button>
                    </div>
                  );
                })}
              </div>
            </WheatCard>
          )}

          {nothing ? (
            <EmptyState title="Nothing logged">{sel} has no hours or time off for the {weekLabel.toLowerCase()}.</EmptyState>
          ) : (
            <>
              <WeekGrid week={week} mode="review" heads={DAY_HEADS} lineActions={lineActions} />
              <div className="flex flex-wrap gap-6 text-small">
                <span><b className="text-ink">Work orders</b> {b.wo} h{b.oos ? ` (out of scope ${b.oos})` : ""}</span>
                <span><b className="text-ink">General</b> {b.general} h</span>
                <span><b className="text-ink">Time off</b> {offText}</span>
              </div>
            </>
          )}
        </div>
      </Page>

      <Dialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        title={dialog?.mode === "reopen" ? `Reopen ${sel}'s week` : `Send ${sel}'s week back`}
        subtitle={
          <span className="text-small text-muted">
            {dialog?.mode === "reopen"
              ? `The ${weekLabel.toLowerCase()} unlocks and goes back to Submitted.`
              : `${first(sel)} gets the reason and the ${weekLabel.toLowerCase()} opens for edits.`}
          </span>
        }
        footer={
          <>
            <Button variant="neutral" onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="primary" disabled={!dialog?.text.trim()} onClick={confirmDialog}>
              {dialog?.mode === "reopen" ? "Reopen week" : "Send week back"}
            </Button>
          </>
        }
      >
        <Field label="Reason" required>
          <TextArea
            autoFocus
            value={dialog?.text ?? ""}
            onChange={(e) => setDialog((d) => (d ? { ...d, text: e.target.value } : d))}
            placeholder={dialog?.mode === "reopen" ? "Wrong WO on Tue" : "Tue 1.5 h belongs on E260412"}
          />
        </Field>
      </Dialog>
    </div>
  );
}

export const approvalsOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Approvals }];
