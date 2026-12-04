import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";
import { REVIEW_WEEK, WORK_ORDERS, customerSite, findWO, type WorkOrder } from "@/mock/data";
import { Checkbox, StatusPill, TypeTag, cx } from "@/ui";
import { taskKey, taskRows, type TaskRow } from "./tasks";

// Add a work order to the week (D177, N61): find the WO, then its Task · Sub-task, and the row lands in the grid.
// Three looks for review: "dialog" (search box in the middle of the page, two steps), "dropdown" (opens over the
// search field on the page, two steps), "split" (work orders left, the highlighted one's tasks right).

export type PickerLook = "dialog" | "dropdown" | "split";
export interface WoPick { wo: WorkOrder; task: string; sub: string; oos: boolean }

interface Section { title: string; items: WorkOrder[] }

/** Yours first (your move, then the rest of yours, then what you logged last week); typing searches every WO. */
function woSections(q: string, me: string): Section[] {
  const s = q.trim().toLowerCase();
  const open = WORK_ORDERS.filter((w) => w.status !== "Delivered");
  if (s) {
    const words = s.split(/\s+/);
    const hit = (w: WorkOrder) => {
      const hay = `${w.wo} ${w.customer} ${w.site} ${w.type}`.toLowerCase();
      return words.every((x) => hay.includes(x));
    };
    const mine = (w: WorkOrder) => Number(w.eng === me || w.qc === me);
    const all = WORK_ORDERS.filter(hit).sort(
      (a, b) => Number(a.status === "Delivered") - Number(b.status === "Delivered") || mine(b) - mine(a),
    );
    return all.length ? [{ title: `${all.length} match${all.length === 1 ? "" : "es"}`, items: all.slice(0, 40) }] : [];
  }
  const move = open.filter((w) => w.eng === me && w.holder === "Urban");
  const yours = open.filter((w) => (w.eng === me || w.qc === me) && !move.includes(w));
  const seen = new Set([...move, ...yours].map((w) => w.wo));
  const recent = REVIEW_WEEK.map((g) => findWO(g.wo)).filter((w): w is WorkOrder => !!w && w.status !== "Delivered" && !seen.has(w.wo));
  const out = [
    { title: "Your move", items: move },
    { title: "Yours, waiting on someone else", items: yours },
    { title: "Logged last week", items: recent },
  ].filter((x) => x.items.length);
  return out.length ? out : [{ title: "Open work orders", items: open }];
}

export function WoPicker({ open, look, me, sheet, start, query, anchor, onPick, onClose }: {
  open: boolean;
  look: PickerLook;
  /** Initials of the person logging. */
  me: string;
  /** Task keys already on this week's sheet, per WO. */
  sheet: Record<string, Set<string>>;
  /** Open straight on this WO's tasks ("+ Task" under a WO). */
  start?: WorkOrder | null;
  /** Text typed before the picker opened. */
  query?: string;
  /** Where the drop-down opens (dropdown look only). */
  anchor?: DOMRect | null;
  onPick: (p: WoPick) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [tq, setTq] = useState("");
  const [chosen, setChosen] = useState<WorkOrder | null>(null);
  const [i, setI] = useState(0);
  const [ti, setTi] = useState(0);
  const [oos, setOos] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const split = look === "split";

  useEffect(() => {
    if (!open) return;
    setQ(start ? "" : query ?? "");
    setTq("");
    setChosen(start ?? null);
    setI(0);
    setTi(0);
    setOos(false);
    setTimeout(() => input.current?.focus(), 0);
  }, [open, start, query]);

  // The drop-down has no scrim: a click outside closes it.
  useEffect(() => {
    if (!open || look !== "dropdown") return;
    const down = (e: MouseEvent) => { if (!panel.current?.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open, look, onClose]);

  const sections = useMemo(() => woSections(q, me), [q, me]);
  const hits = sections.flatMap((s) => s.items);

  // In two steps the task list belongs to the chosen WO; in two panes it follows the highlighted one.
  const inTask = !!chosen;
  const cur = split ? chosen ?? hits[i] ?? null : chosen;
  const on = cur ? sheet[cur.wo] : undefined;
  const rows = useMemo(() => {
    if (!cur) return [];
    const s = split ? "" : tq.trim().toLowerCase();
    return taskRows(cur.type, cur.status).filter((r) => !s || `${r.task} ${r.sub}`.toLowerCase().includes(s));
  }, [cur, tq, split]);
  const pickable = rows.filter((r) => !on?.has(taskKey(r.task, r.sub)));

  if (!open) return null;

  const choose = (w: WorkOrder | undefined) => {
    if (!w) return;
    setChosen(w);
    setTq("");
    setTi(0);
  };
  const back = () => { setChosen(null); setTimeout(() => input.current?.focus(), 0); };
  const pick = (r: TaskRow | undefined) => {
    if (!r || !cur || on?.has(taskKey(r.task, r.sub))) return;
    onPick({ wo: cur, task: r.task, sub: r.sub, oos });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const atEnd = e.currentTarget.selectionStart === e.currentTarget.value.length;
    const n = inTask ? pickable.length : hits.length;
    const step = (d: number) => (inTask ? setTi((x) => Math.max(0, Math.min(x + d, n - 1))) : setI((x) => Math.max(0, Math.min(x + d, n - 1))));
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (inTask) pick(pickable[ti]); else choose(hits[i]); }
    else if (split && e.key === "ArrowRight" && !inTask && atEnd) { e.preventDefault(); choose(hits[i]); }
    else if (split && e.key === "ArrowLeft" && inTask) { e.preventDefault(); back(); }
    else if (!split && e.key === "Backspace" && inTask && !tq && !start) { e.preventDefault(); back(); }
  };

  // ---------- pieces ----------
  const searchRow = (
    <div className={cx("flex flex-none items-center gap-2.5 border-b border-line px-4", look === "dropdown" ? "h-10" : "h-12")}>
      <Search size={16} strokeWidth={1.75} className="flex-none text-muted" />
      {inTask && !split && (
        <span className="flex flex-none items-center gap-1.5 rounded-full bg-selected py-0.5 pl-1.5 pr-1 text-small">
          <TypeTag type={chosen!.type} />
          <b className="text-ink">{chosen!.wo}</b>
          {!start && (
            <button type="button" aria-label="Pick another work order" onClick={back} className="flex h-4 w-4 items-center justify-center rounded-full text-muted hover:bg-mist hover:text-ink">
              <X size={12} strokeWidth={2} />
            </button>
          )}
        </span>
      )}
      <input
        ref={input}
        value={inTask && !split ? tq : q}
        onChange={(e) => {
          if (inTask && !split) { setTq(e.target.value); setTi(0); }
          else { setQ(e.target.value); setI(0); setChosen(null); }
        }}
        onKeyDown={onKey}
        placeholder={inTask && !split ? "Pick the task, or type to filter" : "Search WO#, customer or site"}
        className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
      />
      <kbd className="flex-none rounded-[4px] border border-line px-1.5 text-label font-normal tracking-normal text-muted">Esc</kbd>
    </div>
  );

  let n = -1;
  const woList = (
    <div className="min-h-0 flex-1 overflow-auto py-1.5">
      {!hits.length && (
        <div className="px-4 py-6 text-center text-muted">
          No work order matches “{q}”.<br />If there is no work order for the work, log it as General.
        </div>
      )}
      {sections.map((sec) => (
        <div key={sec.title}>
          <div className="label-caps px-4 pb-1 pt-2.5">{sec.title}</div>
          {sec.items.map((w) => {
            n += 1;
            const k = n;
            const active = split ? (chosen ? chosen.wo === w.wo : k === i) : k === i;
            return (
              <button
                key={w.wo}
                type="button"
                onMouseEnter={() => { if (!chosen || !split) setI(k); }}
                onClick={() => (split ? (chosen?.wo === w.wo ? back() : choose(w)) : choose(w))}
                className={cx(
                  "flex w-full items-center gap-2.5 px-4 py-2 text-left",
                  active && (split && chosen ? "bg-selected shadow-[inset_3px_0_0_var(--usg-green)]" : "bg-mist"),
                )}
              >
                <TypeTag type={w.type} />
                <b className="flex-none text-ink">{w.wo}</b>
                <span className="ellipsis min-w-0 flex-1 text-muted">{customerSite(w)}</span>
                {w.eng !== me && w.qc === me && <span className="flex-none text-small text-muted">QC</span>}
                {sheet[w.wo] && <span className="flex-none text-small font-semibold text-brand">on your week</span>}
                {!split && <StatusPill status={w.status} holder={w.holder} />}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  let lastTask = "";
  let p = -1;
  const taskList = cur && (
    <div className="min-h-0 flex-1 overflow-auto pb-1.5">
      {!rows.length && <div className="px-4 py-6 text-center text-muted">No task matches “{tq}”.</div>}
      {rows.map((r) => {
        const head = r.task !== lastTask;
        lastTask = r.task;
        const taken = !!on?.has(taskKey(r.task, r.sub));
        if (!taken) p += 1;
        const k = p;
        const active = inTask && !taken && k === ti;
        return (
          <div key={taskKey(r.task, r.sub)}>
            {head && (
              <div className="flex items-center gap-2 px-4 pb-1 pt-2.5">
                <span className="label-caps">{r.task}</span>
                {r.fit && <span className="text-small font-semibold text-brand">fits “{cur.status}”</span>}
              </div>
            )}
            <button
              type="button"
              disabled={taken}
              onMouseEnter={() => { if (!taken && inTask) setTi(k); }}
              onClick={() => pick(r)}
              className={cx(
                "flex w-full items-center gap-2 py-1.5 pl-7 pr-4 text-left",
                taken ? "cursor-default text-muted" : "text-ink",
                active && "bg-mist",
                !taken && !active && "hover:bg-mist",
              )}
            >
              <span className="flex-1">{r.sub}</span>
              {taken && <span className="text-small">✓ on your week</span>}
              {active && <span className="text-small text-muted">Enter to add</span>}
            </button>
          </div>
        );
      })}
    </div>
  );

  const woHeader = (w: WorkOrder) => (
    <div className="flex flex-none flex-col gap-1.5 border-b border-line bg-canvas px-4 py-2.5">
      <div className="flex items-center gap-2">
        <TypeTag type={w.type} />
        <b className="text-ink">{w.wo}</b>
        <span className="ellipsis min-w-0 flex-1 text-muted">{customerSite(w)}</span>
      </div>
      <div className="flex items-center gap-2">
        <StatusPill status={w.status} holder={w.holder} />
        <span className="text-small text-muted">Tasks that fit the status are first</span>
      </div>
    </div>
  );

  const footer = (
    <div className="flex flex-none items-center gap-4 border-t border-line bg-canvas px-4 py-2 text-small text-muted">
      {(inTask || split) && <Checkbox checked={oos} onChange={setOos} label={<span className="text-ink">Out of scope</span>} />}
      <span className="ml-auto">
        {split
          ? inTask ? "↑↓ move · Enter adds the row · ← back to work orders" : "↑↓ move · → or click to pick a task · Esc close"
          : inTask ? `↑↓ move · Enter adds the row${start ? "" : " · Backspace back"}` : "↑↓ move · Enter picks the work order · Esc close"}
      </span>
    </div>
  );

  // ---------- the three looks ----------
  if (look === "dropdown") {
    const top = Math.max(8, Math.min(anchor?.top ?? 120, window.innerHeight - 488));
    const left = Math.max(8, Math.min(anchor?.left ?? 24, window.innerWidth - 668));
    return createPortal(
      <div
        ref={panel}
        role="dialog"
        aria-label="Add a work order"
        style={{ position: "fixed", top, left, width: 660 }}
        className="z-40 flex max-h-[480px] flex-col overflow-hidden rounded-card border-[1.5px] border-brand bg-surface shadow-dialog"
      >
        {searchRow}
        {inTask && woHeader(chosen!)}
        {inTask ? taskList : woList}
        {footer}
      </div>,
      document.body,
    );
  }

  const shell = (children: ReactNode, width: number, height?: number) => (
    <div onMouseDown={onClose} className="fixed inset-0 z-40 flex justify-center bg-[color:var(--scrim)] pt-[10vh]">
      <div
        role="dialog"
        aria-modal
        aria-label="Add a work order"
        onMouseDown={(e) => e.stopPropagation()}
        style={{ width, height }}
        className="flex max-h-[78vh] max-w-[94vw] flex-col self-start overflow-hidden rounded-card bg-surface shadow-dialog"
      >
        {children}
      </div>
    </div>
  );

  if (split) {
    return shell(
      <>
        <div className="flex flex-none items-center justify-between px-4 pt-3.5 text-[17px] font-bold text-ink">Add a work order to your week</div>
        {searchRow}
        <div className="flex min-h-0 flex-1">
          <div className="flex w-[400px] flex-none flex-col border-r border-line">{woList}</div>
          <div className="flex min-w-0 flex-1 flex-col">
            {cur ? <>{woHeader(cur)}{taskList}</> : <div className="px-4 py-6 text-center text-muted">Pick a work order on the left.</div>}
          </div>
        </div>
        {footer}
      </>,
      900,
      580,
    );
  }

  return shell(
    <>
      {searchRow}
      {inTask && woHeader(chosen!)}
      {inTask ? taskList : woList}
      {footer}
    </>,
    640,
  );
}
