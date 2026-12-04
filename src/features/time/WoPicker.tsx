import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { REVIEW_WEEK, WORK_ORDERS, customerSite, findWO, type WorkOrder } from "@/mock/data";
import { Checkbox, TypeTag, cx } from "@/ui";
import { taskKey, taskRows, type TaskRow } from "./tasks";

// Add a work order to the week (D177, D178): a search box in the middle of the page. Pick the WO, then the
// sub-task; the row lands in the grid. The WO's status is not shown here (D178); the tasks that fit it still
// come first, under "Suggested" (N3).

export interface WoPick { wo: WorkOrder; task: string; sub: string; oos: boolean }

/** The box both pickers sit in: scrim, white card near the top of the page. */
export function PickerShell({ label, width = 640, onClose, children }: { label: string; width?: number; onClose: () => void; children: ReactNode }) {
  return (
    <div onMouseDown={onClose} className="fixed inset-0 z-40 flex justify-center bg-[color:var(--scrim)] pt-[10vh]">
      <div
        role="dialog"
        aria-modal
        aria-label={label}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ width }}
        className="flex max-h-[78vh] max-w-[94vw] flex-col self-start overflow-hidden rounded-card bg-surface shadow-dialog"
      >
        {children}
      </div>
    </div>
  );
}

export function PickerSearch({ value, onChange, onKeyDown, placeholder, token, inputRef }: {
  value: string;
  onChange: (v: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  placeholder: string;
  token?: ReactNode;
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  return (
    <div className="flex h-12 flex-none items-center gap-2.5 border-b border-line px-4">
      <Search size={16} strokeWidth={1.75} className="flex-none text-muted" />
      {token}
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
      />
      <kbd className="flex-none rounded-[4px] border border-line px-1.5 text-label font-normal tracking-normal text-muted">Esc</kbd>
    </div>
  );
}

export function Token({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="flex max-w-[60%] flex-none items-center gap-1.5 rounded-full bg-selected py-0.5 pl-2 pr-1 text-small">
      {children}
      {onRemove && (
        <button type="button" aria-label="Back" onClick={onRemove} className="flex h-4 w-4 flex-none items-center justify-center rounded-full text-muted hover:bg-mist hover:text-ink">
          <X size={12} strokeWidth={2} />
        </button>
      )}
    </span>
  );
}

export const PickerHeading = ({ children }: { children: ReactNode }) => <div className="label-caps px-4 pb-1 pt-2.5">{children}</div>;

/** Main name first, the parent Task muted after it: "Base Model  Modeling". Not nested under the Task. */
export const TaskName = ({ task, sub }: { task: string; sub: string }) => (
  <span className="flex min-w-0 items-baseline gap-2">
    <span className="ellipsis text-ink">{sub || task}</span>
    {sub && <span className="ellipsis flex-none text-small text-muted">{task}</span>}
  </span>
);

interface Section { title: string; items: WorkOrder[] }

/** Yours first (your move, then the rest of yours, then what you logged last week); typing searches every WO. */
function woSections(q: string, me: string): Section[] {
  const s = q.trim().toLowerCase();
  const open = WORK_ORDERS.filter((w) => w.status !== "Delivered");
  if (s) {
    const words = s.split(/\s+/);
    const hit = (w: WorkOrder) => words.every((x) => `${w.wo} ${w.customer} ${w.site} ${w.type}`.toLowerCase().includes(x));
    const mine = (w: WorkOrder) => Number(w.eng === me || w.qc === me);
    const all = WORK_ORDERS.filter(hit).sort((a, b) => Number(a.status === "Delivered") - Number(b.status === "Delivered") || mine(b) - mine(a));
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

export function WoPicker({ open, me, sheet, start, query, onPick, onClose }: {
  open: boolean;
  /** Initials of the person logging. */
  me: string;
  /** Task keys already on this week's sheet, per WO. */
  sheet: Record<string, Set<string>>;
  /** Open straight on this WO's tasks ("+ Task" under a WO, or N63's "log it there"). */
  start?: WorkOrder | null;
  query?: string;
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

  const sections = useMemo(() => woSections(q, me), [q, me]);
  const hits = sections.flatMap((s) => s.items);
  const on = chosen ? sheet[chosen.wo] : undefined;
  const rows = useMemo(() => {
    if (!chosen) return [];
    const s = tq.trim().toLowerCase();
    return taskRows(chosen.type, chosen.status).filter((r) => !s || `${r.task} ${r.sub}`.toLowerCase().includes(s));
  }, [chosen, tq]);
  const pickable = rows.filter((r) => !on?.has(taskKey(r.task, r.sub)));

  if (!open) return null;

  const choose = (w: WorkOrder | undefined) => { if (w) { setChosen(w); setTq(""); setTi(0); } };
  const back = () => { setChosen(null); setTimeout(() => input.current?.focus(), 0); };
  const pick = (r: TaskRow | undefined) => {
    if (r && chosen && !on?.has(taskKey(r.task, r.sub))) onPick({ wo: chosen, task: r.task, sub: r.sub, oos });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const n = chosen ? pickable.length : hits.length;
    const step = (d: number) => (chosen ? setTi((x) => Math.max(0, Math.min(x + d, n - 1))) : setI((x) => Math.max(0, Math.min(x + d, n - 1))));
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (chosen) pick(pickable[ti]); else choose(hits[i]); }
    else if (e.key === "Backspace" && chosen && !tq && !start) { e.preventDefault(); back(); }
  };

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
          <PickerHeading>{sec.title}</PickerHeading>
          {sec.items.map((w) => {
            n += 1;
            const k = n;
            return (
              <button
                key={w.wo}
                type="button"
                onMouseEnter={() => setI(k)}
                onClick={() => choose(w)}
                className={cx("flex w-full items-center gap-2.5 px-4 py-2 text-left", k === i && "bg-mist")}
              >
                <TypeTag type={w.type} />
                <b className="flex-none text-ink">{w.wo}</b>
                <span className="ellipsis min-w-0 flex-1 text-muted">{customerSite(w)}</span>
                {w.eng !== me && w.qc === me && <span className="flex-none text-small text-muted">QC</span>}
                {sheet[w.wo] && <span className="flex-none text-small font-semibold text-brand">on your week</span>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  let p = -1;
  let lastFit: boolean | null = null;
  const taskList = (
    <div className="min-h-0 flex-1 overflow-auto pb-1.5">
      {!rows.length && <div className="px-4 py-6 text-center text-muted">No task matches “{tq}”.</div>}
      {rows.map((r) => {
        const head = r.fit !== lastFit && !tq ? (r.fit ? "Suggested" : "All tasks") : "";
        lastFit = r.fit;
        const taken = !!on?.has(taskKey(r.task, r.sub));
        if (!taken) p += 1;
        const k = p;
        const active = !taken && k === ti;
        return (
          <div key={taskKey(r.task, r.sub)}>
            {head && <PickerHeading>{head}</PickerHeading>}
            <button
              type="button"
              disabled={taken}
              onMouseEnter={() => { if (!taken) setTi(k); }}
              onClick={() => pick(r)}
              className={cx("flex w-full items-center gap-2 px-4 py-1.5 text-left", taken && "cursor-default opacity-60", active && "bg-mist")}
            >
              <span className="min-w-0 flex-1"><TaskName task={r.task} sub={r.sub} /></span>
              {taken && <span className="text-small text-muted">✓ on your week</span>}
              {active && <span className="text-small text-muted">Enter to add</span>}
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <PickerShell label="Add a work order" onClose={onClose}>
      <PickerSearch
        inputRef={input}
        value={chosen ? tq : q}
        onChange={(v) => { if (chosen) { setTq(v); setTi(0); } else { setQ(v); setI(0); } }}
        onKeyDown={onKey}
        placeholder={chosen ? "Pick the task, or type to filter" : "Search WO#, customer or site"}
        token={chosen && (
          <Token onRemove={start ? undefined : back}>
            <TypeTag type={chosen.type} />
            <b className="flex-none text-ink">{chosen.wo}</b>
            <span className="ellipsis text-muted">{customerSite(chosen)}</span>
          </Token>
        )}
      />
      {chosen ? taskList : woList}
      <div className="flex flex-none items-center gap-4 border-t border-line bg-canvas px-4 py-2 text-small text-muted">
        {chosen && <Checkbox checked={oos} onChange={setOos} label={<span className="text-ink">Out of scope</span>} />}
        <span className="ml-auto">
          {chosen ? `↑↓ move · Enter adds the row${start ? "" : " · Backspace back"}` : "↑↓ move · Enter picks the work order · Esc close"}
        </span>
      </div>
    </PickerShell>
  );
}
