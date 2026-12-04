import { Fragment, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Flag, HourCell, StatusPill, cx, fmtHours } from "@/ui";
import { DAYS } from "@/mock/data";
import { dayTotals, fmtTotal, groupTotal, isGeneral, lineTotal, sum, type Hours, type Week, type WeekGroup, type WeekLine } from "./week";

// Week grid grouped by work order (README §6, §7). "edit" = My time (HourCells), "review" = Approvals (read-only text,
// comments under the task, flagged lines wheat, per-line actions).
const COLS = {
  edit: { cols: "minmax(0,1.3fr) minmax(0,1.2fr) repeat(7,56px) 60px 28px", min: "min-w-[980px]" },
  review: { cols: "minmax(0,1.4fr) minmax(0,1.2fr) repeat(7,48px) 56px 104px", min: "min-w-[940px]" },
};
const MUTED_DAY = { color: "var(--chart-5)" };

export function WeekGrid({
  week, mode, heads, today = -1, readOnly, subLabel = "Sub-task", groupHint, onCell, addTask, lineActions, footer,
}: {
  week: Week;
  mode: "edit" | "review";
  heads: string[];
  /** Day index that gets the green header (edit only). */
  today?: number;
  readOnly?: boolean;
  subLabel?: string;
  groupHint?: (g: WeekGroup) => ReactNode;
  onCell?: (gi: number, li: number, d: number, v: Hours) => void;
  /** Row under each group (edit: "+ Task"). */
  addTask?: (g: WeekGroup, gi: number) => ReactNode;
  /** Last column of a line: ⋯ in edit, "↩ send · ⇄ move" in review. */
  lineActions?: (l: WeekLine, gi: number, li: number) => ReactNode;
  /** Between the groups and the day-total row. */
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const edit = mode === "edit";
  const { cols, min } = COLS[mode];
  const grid = { gridTemplateColumns: cols };
  const totals = dayTotals(week);
  const rowCount = sum(week.groups.map((g) => g.lines.length));

  // Tab moves across (native order); Enter moves down, Shift+Enter up. HourCell commits on blur first.
  const onKey = (r: number, d: number) => (e: KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const step = e.shiftKey ? -1 : 1;
    for (let n = r + step; n >= 0 && n < rowCount; n += step) {
      const el = ref.current?.querySelector<HTMLInputElement>(`[data-cell="${n}-${d}"] input`);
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
          <span>{subLabel}</span>
          {heads.map((h, d) => (
            <span
              key={h}
              style={d >= 5 ? MUTED_DAY : undefined}
              className={cx(edit ? "text-center" : "text-right", d === today && "text-brand")}
            >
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
                <div className="col-span-9 flex min-w-0 items-center gap-2.5">
                  <b className="flex-none">{g.wo}</b>
                  {g.title && <span className="ellipsis">{g.title}</span>}
                  {g.status && g.holder && <StatusPill status={g.status} holder={g.holder} />}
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
                      !edit && (l.flagged ? "bg-wheat" : "bg-surface"),
                    )}
                  >
                    {edit ? (
                      <span className="ellipsis">{l.task}</span>
                    ) : (
                      <div className="flex min-w-0 flex-col">
                        <span className="ellipsis">{l.task}</span>
                        {l.note && <span className="ellipsis text-small italic text-muted">“{l.note}”</span>}
                      </div>
                    )}
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="ellipsis">{l.sub}</span>
                      {l.oos && <Flag kind="oos" title="Out of scope">OOS</Flag>}
                    </span>

                    {l.hours.map((h, d) => {
                      const off = week.off[d];
                      if (!edit) {
                        if (off === "Hol" || off === "PTO") {
                          return <span key={d} style={MUTED_DAY} className="text-right text-label font-medium tracking-normal">{off}</span>;
                        }
                        return (
                          <span key={d} className={cx("text-right font-semibold", l.sentBack ? "text-danger" : "text-ink")}>
                            {fmtHours(h)}
                          </span>
                        );
                      }
                      return (
                        <span key={d} data-cell={`${r}-${d}`} onKeyDown={onKey(r, d)} className="inline-flex">
                          <HourCell
                            value={off ? "" : h}
                            state={off === "PTO" ? "pto" : off === "Hol" ? "holiday" : undefined}
                            readOnly={readOnly}
                            onChange={(v) => onCell?.(gi, li, d, v)}
                          />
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

        {footer}

        {/* Day totals */}
        <div style={grid} className={cx("grid items-center gap-1.5 px-3.5 font-bold text-ink", edit ? "h-10" : "h-[38px]")}>
          <span>Day total</span>
          <span />
          {DAYS.map((_, d) => {
            const off = week.off[d];
            if (off) {
              return (
                <span
                  key={d}
                  className={cx("text-label tracking-normal", edit ? "text-center text-slate" : "text-right font-medium text-muted")}
                >
                  {off}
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
