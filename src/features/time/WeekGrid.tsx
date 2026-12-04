import { Fragment, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Flag, HourCell, StatusPill, cx, fmtHours } from "@/ui";
import { DAYS } from "@/mock/data";
import { TaskName } from "./WoPicker";
import {
  dayTotals, fmtTotal, groupTotal, isDayOff, isGeneral, lineTotal, num, offLabel, sum, type Hours, type Week, type WeekGroup, type WeekLine,
} from "./week";

// Week grid grouped by work order (README §6, §7).
// "edit" = My time: one Task column (sub-task first, its Task muted beside it, D183), no WO status, a note on every
// entry (green corner = has a note; wheat = General entry still needs one), and a Time off row under General.
// "review" = Approvals (read-only text, comments under the task, flagged lines wheat, per-line actions).
const COLS = {
  edit: { cols: "minmax(0,1fr) repeat(7,56px) 60px 28px", min: "min-w-[900px]", label: 1 },
  review: { cols: "minmax(0,1.4fr) minmax(0,1.2fr) repeat(7,48px) 56px 104px", min: "min-w-[940px]", label: 2 },
};
const MUTED_DAY = { color: "var(--chart-5)" };

export interface Cell { gi: number; li: number; d: number }

/** A General entry with hours needs a note (N5). */
export const needsNote = (g: WeekGroup, l: WeekLine, d: number) => isGeneral(g) && num(l.hours[d]) > 0 && !l.notes?.[d]?.trim();

const Chip = ({ children, title }: { children: ReactNode; title?: string }) => (
  <span title={title} className="ellipsis flex-none rounded-full bg-sunken px-2 py-px text-small text-slate">{children}</span>
);

export function WeekGrid({
  week, mode, heads, today = -1, readOnly, groupHint, onCell, addTask, lineActions, footer, selected, onSelect, onNoteKey, onOffClick, cellMode = "type", onCellOpen, afterLine,
}: {
  week: Week;
  mode: "edit" | "review";
  heads: string[];
  /** Day index that gets the green header (edit only). */
  today?: number;
  readOnly?: boolean;
  groupHint?: (g: WeekGroup) => ReactNode;
  onCell?: (gi: number, li: number, d: number, v: Hours) => void;
  /** Row under each group (edit: "+ Task"). */
  addTask?: (g: WeekGroup, gi: number) => ReactNode;
  /** Last column of a line: ⋯ in edit, "↩ send · ⇄ move" in review. */
  lineActions?: (l: WeekLine, gi: number, li: number) => ReactNode;
  /** Between the groups and the day-total row. */
  footer?: ReactNode;
  /** Edit: the entry the note bar is showing. */
  selected?: Cell | null;
  onSelect?: (c: Cell) => void;
  /** Edit: a letter typed in an hour cell starts that entry's note. */
  onNoteKey?: (c: Cell, key: string) => void;
  /** Edit: a day in the Time off row was clicked. */
  onOffClick?: (d: number) => void;
  /** Edit: "type" = hours are typed in the cell; "button" = a click opens the entry box. */
  cellMode?: "type" | "button";
  /** Edit: open the entry's editor (double-click, or a key in button mode). */
  onCellOpen?: (c: Cell, key?: string) => void;
  /** Edit: a row under a line (the note under the row). */
  afterLine?: (l: WeekLine, gi: number, li: number) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const edit = mode === "edit";
  const { cols, min, label } = COLS[mode];
  const grid = { gridTemplateColumns: cols };
  const totals = dayTotals(week);
  const rowCount = sum(week.groups.map((g) => g.lines.length));

  // Tab moves across (native order); Enter moves down, Shift+Enter up. HourCell commits on blur first.
  const onKey = (r: number, c: Cell) => (e: KeyboardEvent) => {
    if (cellMode === "button" && onCellOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onCellOpen(c); return; }
      if (e.key.length === 1 && /[0-9.a-z]/i.test(e.key)) { e.preventDefault(); onCellOpen(c, e.key); return; }
      return;
    }
    if (onNoteKey && e.key.length === 1 && /[a-z]/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      onNoteKey(c, e.key);
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const step = e.shiftKey ? -1 : 1;
    for (let n = r + step; n >= 0 && n < rowCount; n += step) {
      const el = ref.current?.querySelector<HTMLInputElement>(`[data-cell="${n}-${c.d}"] input`);
      if (el) { el.focus(); el.select(); return; }
    }
  };

  let row = -1;
  return (
    <div ref={ref} className="overflow-x-auto rounded-card border border-line bg-surface">
      <div className={min}>
        {/* Column header */}
        <div style={grid} className="label-caps grid h-[34px] items-center gap-1.5 border-b border-line bg-sunken px-3.5 tracking-[.06em]">
          <span>Task</span>
          {!edit && <span>Sub-task</span>}
          {heads.map((h, d) => (
            <span key={h} style={d >= 5 ? MUTED_DAY : undefined} className={cx(edit ? "text-center" : "text-right", d === today && "text-brand")}>
              {h}
            </span>
          ))}
          <span className="text-right">Total</span>
          <span />
        </div>

        {week.groups.map((g, gi) => {
          const gen = isGeneral(g);
          const hint = groupHint?.(g);
          return (
            <Fragment key={g.wo}>
              <div
                style={grid}
                className={cx(
                  "grid items-center gap-1.5 border-b border-l-[3px] border-b-line-row px-3.5 text-ink",
                  edit ? "h-[34px]" : "h-8",
                  gen ? "border-l-slate bg-sunken" : "border-l-brand bg-selected",
                )}
              >
                <div style={{ gridColumn: `span ${label + 7}` }} className="flex min-w-0 items-center gap-2.5">
                  <b className="flex-none">{g.wo}</b>
                  {g.title && <span className="ellipsis">{g.title}</span>}
                  {!edit && g.status && g.holder && <StatusPill status={g.status} holder={g.holder} />}
                  {hint && <span className="ellipsis text-small text-muted">{hint}</span>}
                </div>
                <b className="text-right">{g.lines.length ? fmtTotal(groupTotal(g)) : ""}</b>
                <span />
              </div>

              {g.lines.map((l, li) => {
                row += 1;
                const r = row;
                return (
                  <Fragment key={l.id}>
                  <div
                    data-line={l.id}
                    style={grid}
                    className={cx(
                      "grid items-center gap-1.5 border-b border-line-row pl-7 pr-3.5 text-ink",
                      edit ? "min-h-[38px] py-[3px]" : "min-h-[34px] py-1",
                      !edit && (l.flagged ? "bg-wheat" : "bg-surface"),
                    )}
                  >
                    {edit ? (
                      <span className="flex min-w-0 items-center gap-2">
                        <TaskName task={l.task} sub={l.sub} />
                        {l.oos && <Flag kind="oos" title="Out of scope">OOS</Flag>}
                        {l.cls && <Chip title="General class">{l.cls}</Chip>}
                        {l.customer && <Chip title="Customer and site">{l.customer}{l.site ? ` — ${l.site}` : ""}</Chip>}
                      </span>
                    ) : (
                      <>
                        <div className="flex min-w-0 flex-col">
                          <span className="ellipsis">{l.task}</span>
                          {l.note && <span className="ellipsis text-small italic text-muted">“{l.note}”</span>}
                        </div>
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="ellipsis">{l.sub}</span>
                          {l.oos && <Flag kind="oos" title="Out of scope">OOS</Flag>}
                        </span>
                      </>
                    )}

                    {l.hours.map((h, d) => {
                      const off = week.off[d];
                      if (!edit) {
                        if (isDayOff(off)) {
                          return <span key={d} style={MUTED_DAY} className="text-right text-label font-medium tracking-normal">{off === "Hol" ? "Hol" : off}</span>;
                        }
                        return (
                          <span key={d} className={cx("text-right font-semibold", l.sentBack ? "text-danger" : "text-ink")}>
                            {fmtHours(h)}
                          </span>
                        );
                      }
                      const c = { gi, li, d };
                      const note = l.notes?.[d]?.trim();
                      const sel = selected && selected.gi === gi && selected.li === li && selected.d === d;
                      return (
                        <span
                          key={d}
                          data-cell={`${r}-${d}`}
                          title={note || undefined}
                          onKeyDown={onKey(r, c)}
                          onFocus={() => onSelect?.(c)}
                          onDoubleClick={() => !isDayOff(off) && !readOnly && onCellOpen?.(c)}
                          className={cx("inline-flex rounded-input", sel && "outline outline-2 outline-offset-1 outline-[color:var(--usg-green)]")}
                        >
                          {cellMode === "button" && !isDayOff(off) && !readOnly ? (
                            <button
                              type="button"
                              onClick={() => onCellOpen?.(c)}
                              className={cx(
                                "h-[30px] w-14 rounded-input border px-2 text-right font-semibold text-ink hover:border-brand focus:border-[1.5px] focus:border-brand focus:outline-none",
                                needsNote(g, l, d)
                                  ? "border-[color:var(--wheat-border)] bg-[linear-gradient(225deg,var(--holder-customer-dot)_7px,var(--wheat-bg)_7px)]"
                                  : note ? "border-line bg-[linear-gradient(225deg,var(--usg-green)_7px,transparent_7px)]" : "border-line bg-surface",
                              )}
                            >
                              {fmtHours(h)}
                            </button>
                          ) : (
                          <HourCell
                            value={isDayOff(off) ? "" : h}
                            state={off === "Hol" ? "holiday" : isDayOff(off) ? "pto" : needsNote(g, l, d) ? "missing" : note ? "note" : undefined}
                            label={isDayOff(off) ? (off === "Hol" ? "Hol" : off) : undefined}
                            readOnly={readOnly}
                            onChange={(v) => onCell?.(gi, li, d, v)}
                          />
                          )}
                        </span>
                      );
                    })}

                    <b className="text-right">{fmtTotal(lineTotal(l))}</b>
                    {lineActions ? lineActions(l, gi, li) : <span />}
                  </div>
                  {afterLine?.(l, gi, li)}
                  </Fragment>
                );
              })}

              {addTask && <div className="border-b border-line pb-2 pl-7 pr-3.5 pt-1.5">{addTask(g, gi)}</div>}
            </Fragment>
          );
        })}

        {/* Time off: one all-day record per day, no hours (C5). Click a day to add or change it. */}
        {edit && (
          <>
            <div style={grid} className="grid h-[34px] items-center gap-1.5 border-b border-l-[3px] border-b-line-row border-l-slate bg-sunken px-3.5 text-ink">
              <div style={{ gridColumn: `span ${label + 7}` }} className="flex items-center gap-2.5">
                <b>Time off</b>
                <span className="text-small text-muted">A whole day, no hours · Remote marks where you worked and keeps your hours</span>
              </div>
            </div>
            <div style={grid} className="grid min-h-[38px] items-center gap-1.5 border-b border-line py-[3px] pl-7 pr-3.5 text-ink">
              <span className="text-muted">{week.off.some(Boolean) ? "Days off" : "No time off this week"}</span>
              {week.off.map((o, d) => {
                const note = week.offNotes?.[d];
                if (o === "Hol") {
                  return <span key={d} title="Company holiday" className="inline-flex h-[30px] w-14 items-center justify-center rounded-input bg-sunken text-label font-semibold tracking-normal text-slate">Holiday</span>;
                }
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={readOnly}
                    title={note || undefined}
                    onClick={() => onOffClick?.(d)}
                    className={cx(
                      "inline-flex h-[30px] w-14 items-center justify-center rounded-input text-label font-semibold tracking-normal",
                      o ? "bg-brand-tint text-brand" : "border border-dashed border-line text-line-strong hover:border-brand hover:text-brand",
                      readOnly && "cursor-default",
                      o && note && "bg-[linear-gradient(225deg,var(--usg-green)_7px,var(--success-bg)_7px)]",
                    )}
                  >
                    {o ? offLabel(o) : readOnly ? "" : "+"}
                  </button>
                );
              })}
              <span />
              <span />
            </div>
          </>
        )}

        {footer}

        {/* Day totals */}
        <div style={grid} className={cx("grid items-center gap-1.5 px-3.5 font-bold text-ink", edit ? "h-10" : "h-[38px]")}>
          <span>Day total</span>
          {!edit && <span />}
          {DAYS.map((_, d) => {
            const off = week.off[d];
            if (isDayOff(off)) {
              return (
                <span key={d} className={cx("text-label tracking-normal", edit ? "text-center text-slate" : "text-right font-medium text-muted")}>
                  {off === "Hol" ? "Hol" : off}
                </span>
              );
            }
            const t = totals[d];
            if (!t && d >= 5) return <span key={d} />;
            return (
              <span key={d} style={t ? undefined : MUTED_DAY} className={cx("text-right", edit && "pr-2")}>
                {fmtTotal(t)}
              </span>
            );
          })}
          <span className="text-right">{fmtTotal(sum(totals))}</span>
          <span />
        </div>
      </div>
    </div>
  );
}
