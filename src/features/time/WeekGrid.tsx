import { Fragment, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Flag, HourCell, StatusPill, cx, fmtHours } from "@/ui";
import { DAYS } from "@/mock/data";
import { TaskName } from "./WoPicker";
import {
  dayTotals, fmtTotal, groupTotal, isDayOff, isGeneral, lineTotal, num, offHrs, sum, type Hours, type Week, type WeekGroup, type WeekLine,
} from "./week";

// Week grid grouped by work order (README §6, §7).
// "edit" = My time: one Task column (sub-task first, its Task muted beside it, D183), no WO status, a note on every
// entry (green corner = has a note), and a Time off row under General: hours by day, beside the day's work (D203).
// Only a company holiday shades the day. A General entry with no note is caught at Submit, not marked in the grid (D193).
// "review" = Approvals (read-only text, comments under the task; click a line for its actions, D196).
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
  week, mode, heads, today = -1, readOnly, groupHint, onCell, addTask, lineActions, footer, onOffClick, onCellOpen,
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
  /** Edit: a day in the Time off row was clicked. */
  onOffClick?: (d: number) => void;
  /** Edit: open the entry box (click the cell, Enter, or type a number or letter in it; D189). */
  onCellOpen?: (c: Cell, key?: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const edit = mode === "edit";
  const { cols, min, label } = COLS[mode];
  const grid = { gridTemplateColumns: cols };
  const totals = dayTotals(week);
  const rowCount = sum(week.groups.map((g) => g.lines.length));
  const offDays = week.off.map((o, d) => (o && o !== "Hol" ? d : -1)).filter((d) => d >= 0);
  const offTotal = sum(offDays.map((d) => offHrs(week, d)));
  const offTypes = [...new Set(offDays.map((d) => week.off[d]))].join(", ");

  // A cell is a button: click, Enter or Space opens the entry box; a number or letter opens it with that key typed.
  // Tab moves across (native order); the arrow keys move between cells.
  const onKey = (r: number, c: Cell) => (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (onCellOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onCellOpen(c); return; }
    if (onCellOpen && e.key.length === 1 && /[0-9.a-z]/i.test(e.key)) { e.preventDefault(); onCellOpen(c, e.key); return; }
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!move) return;
    e.preventDefault();
    for (let n = r + move[0], d = c.d + move[1]; n >= 0 && n < rowCount && d >= 0 && d < 7; n += move[0], d += move[1]) {
      const el = ref.current?.querySelector<HTMLButtonElement>(`[data-cell="${n}-${d}"] button`);
      if (el) { el.focus(); return; }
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
                  <div
                    key={l.id}
                    data-line={l.id}
                    style={grid}
                    className={cx(
                      "grid items-center gap-1.5 border-b border-line-row pl-7 pr-3.5 text-ink",
                      edit ? "min-h-[38px] py-[3px]" : "min-h-[34px] py-1",
                      !edit && "bg-surface",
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
                          return <span key={d} className="h-[22px] rounded-[3px] bg-sunken" />;
                        }
                        return (
                          <span key={d} className={cx("text-right font-semibold", l.sentBack ? "text-danger" : "text-ink")}>
                            {fmtHours(h)}
                          </span>
                        );
                      }
                      const c = { gi, li, d };
                      const note = l.notes?.[d]?.trim();
                      return (
                        <span
                          key={d}
                          data-cell={`${r}-${d}`}
                          title={note || undefined}
                          onKeyDown={onKey(r, c)}
                          className="inline-flex rounded-input"
                        >
                          {!isDayOff(off) && !readOnly ? (
                            <button
                              type="button"
                              onClick={() => onCellOpen?.(c)}
                              className={cx(
                                "h-[30px] w-14 rounded-input border px-2 text-right font-semibold text-ink hover:border-brand focus:border-[1.5px] focus:border-brand focus:outline-none",
                                note ? "border-line bg-[linear-gradient(225deg,var(--usg-green)_7px,transparent_7px)]" : "border-line bg-surface",
                              )}
                            >
                              {fmtHours(h)}
                            </button>
                          ) : (
                          <HourCell
                            value={isDayOff(off) ? "" : h}
                            state={off === "Hol" ? "holiday" : isDayOff(off) ? "pto" : note ? "note" : undefined}
                            label={isDayOff(off) ? "" : undefined}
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
                );
              })}

              {addTask && <div className="border-b border-line pb-2 pl-7 pr-3.5 pt-1.5">{addTask(g, gi)}</div>}
            </Fragment>
          );
        })}

        {/* Time off: hours by day, with a type (D203). Click a day to add or change it. Not part of the hours-logged totals. */}
        {(edit || offDays.length > 0) && (
          <>
            <div style={grid} className="grid h-[34px] items-center gap-1.5 border-b border-l-[3px] border-b-line-row border-l-slate bg-sunken px-3.5 text-ink">
              <div style={{ gridColumn: `span ${label + 7}` }} className="flex items-center gap-2.5">
                <b>Time off</b>
              </div>
            </div>
            <div style={grid} className="grid min-h-[38px] items-center gap-1.5 border-b border-line py-[3px] pl-7 pr-3.5 text-ink">
              <span className={offTypes ? "ellipsis text-ink" : "text-muted"}>{offTypes || "No time off this week"}</span>
              {!edit && <span />}
              {week.off.map((o, d) => {
                const note = week.offNotes?.[d];
                if (!edit) {
                  return <span key={d} title={o && o !== "Hol" ? [o, note].filter(Boolean).join(": ") : undefined} className="text-right font-semibold text-ink">{o && o !== "Hol" ? fmtHours(offHrs(week, d)) : ""}</span>;
                }
                if (o === "Hol") {
                  return <span key={d} title="Company holiday" className="inline-flex h-[30px] w-14 items-center justify-center rounded-input bg-sunken text-label font-semibold tracking-normal text-slate">Holiday</span>;
                }
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={readOnly}
                    title={o ? [o, note].filter(Boolean).join(": ") : undefined}
                    onClick={() => onOffClick?.(d)}
                    className={cx(
                      "inline-flex h-[30px] w-14 items-center rounded-input font-semibold",
                      o ? "justify-end bg-brand-tint px-2 text-brand" : "justify-center",
                      o ? "" : "border border-dashed border-line text-line-strong hover:border-brand hover:text-brand",
                      readOnly && "cursor-default",
                      o && note && "bg-[linear-gradient(225deg,var(--usg-green)_7px,var(--success-bg)_7px)]",
                    )}
                  >
                    {o ? fmtHours(offHrs(week, d)) : readOnly ? "" : "+"}
                  </button>
                );
              })}
              <b className="text-right">{offTotal ? fmtTotal(offTotal) : ""}</b>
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
              // Edit: the Time off row above names the day. Review has no such row, so the total row does.
              return edit ? <span key={d} /> : <span key={d} className="text-right text-label font-medium tracking-normal text-muted">{off === "Hol" ? "Hol" : off}</span>;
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
