// Building blocks for the to-do cards (Home and the WO page).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, CalendarDays, Search, X } from "lucide-react";
import { usePersona } from "@/app/mockup";
import { Button, MenuItem, Popover, TypeTag, cx, useToast } from "@/ui";
import { WORK_ORDERS, findWO, isDone } from "@/mock/data";
import { NEXT_MONDAY, dueLabel, isoOf, offsetOf } from "./dates";
import { addTodo, patchTodo, removeTodo, type Todo } from "./store";

const FRIDAY = 2; // Fri Dec 4 in the sample data

export function TodoCheck({ done, onToggle }: { done: boolean; onToggle: () => void }) {
  return (
    <button
      aria-label={done ? "Mark not done" : "Mark done"}
      onClick={onToggle}
      className={cx(
        "inline-flex h-[17px] w-[17px] flex-none items-center justify-center rounded-full border-[1.5px] text-[10px] font-bold transition-colors",
        done ? "border-brand bg-brand text-white" : "border-line-strong bg-surface text-transparent hover:border-brand hover:text-brand",
      )}
    >
      ✓
    </button>
  );
}

/** Pick a job from a list: your own jobs first, or search by WO#, customer or site. */
function JobList({ current, onPick }: { current?: string; onPick: (wo?: string) => void }) {
  const me = usePersona();
  const [q, setQ] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    const open = WORK_ORDERS.filter((w) => !isDone(w.status));
    return s
      ? open.filter((w) => `${w.wo} ${w.customer} ${w.site}`.toLowerCase().includes(s)).slice(0, 8)
      : open.filter((w) => w.eng === me.initials || w.qc === me.initials).slice(0, 10);
  }, [q, me.initials]);
  return (
    <div className="w-[330px]">
      <div className="mx-2 mb-1 flex items-center gap-1.5 rounded-input border border-line-strong px-2">
        <Search size={13} strokeWidth={1.75} className="text-muted" />
        <input
          ref={ref}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) onPick(hits[0].wo); }}
          placeholder="Search any job"
          className="h-control-sm flex-1 bg-transparent text-small focus:outline-none"
        />
      </div>
      <div className="label-caps px-3 pb-0.5 pt-1">{q ? "Matches" : "Your jobs"}</div>
      {hits.map((w) => (
        <MenuItem key={w.wo} onClick={() => onPick(w.wo)}>
          <TypeTag type={w.type} />
          <b className="flex-none">{w.wo}</b>
          <span className="ellipsis min-w-0 text-muted">{w.customer} — {w.site}</span>
        </MenuItem>
      ))}
      {!hits.length && <div className="px-3 py-2 text-small text-muted">No job matches.</div>}
      {current && <MenuItem muted onClick={() => onPick(undefined)}>No job</MenuItem>}
    </div>
  );
}

/** The job on a row. With none it is a faint "Job" that shows on row hover; click to pick one. */
function JobChip({ wo, onChange }: { wo?: string; onChange: (wo?: string) => void }) {
  const nav = useNavigate();
  const w = findWO(wo);
  return (
    <Popover
      align="right"
      trigger={(toggle) =>
        wo ? (
          <span className="inline-flex h-5 flex-none items-center rounded-full bg-sunken text-[11px] font-semibold text-slate" title={w ? `${w.customer} — ${w.site} · ${w.status}` : wo}>
            <button onClick={() => nav(`/wo/${encodeURIComponent(wo)}`)} className="rounded-l-full pl-2 pr-1 hover:text-brand">{wo}</button>
            <button onClick={toggle} aria-label="Change the job" title="Change the job" className="rounded-r-full pl-0.5 pr-1.5 text-muted hover:text-brand">▾</button>
          </span>
        ) : (
          <button onClick={toggle} title="Link to a job" className="inline-flex h-5 flex-none items-center gap-1 rounded-full px-1.5 text-[11px] font-semibold text-muted opacity-0 hover:bg-mist focus:opacity-100 group-hover:opacity-100">
            <Briefcase size={12} strokeWidth={1.9} />Job
          </button>
        )
      }
    >
      {(close) => <JobList current={wo} onPick={(next) => { onChange(next); close(); }} />}
    </Popover>
  );
}

function DueMenu({ due, onPick }: { due?: number; onPick: (d?: number) => void }) {
  return (
    <>
      <MenuItem onClick={() => onPick(0)}>Today</MenuItem>
      <MenuItem onClick={() => onPick(1)}>Tomorrow</MenuItem>
      <MenuItem onClick={() => onPick(FRIDAY)}>Friday</MenuItem>
      <MenuItem onClick={() => onPick(NEXT_MONDAY)}>Next Monday</MenuItem>
      <div className="flex items-center gap-2 px-3 py-1.5">
        <span className="text-muted">Date</span>
        <input
          type="date"
          defaultValue={due !== undefined ? isoOf(due) : ""}
          onChange={(e) => e.target.value && onPick(offsetOf(e.target.value))}
          className="h-control-sm flex-1 rounded-input border border-line-strong px-1.5 text-small"
        />
      </div>
      {due !== undefined && <MenuItem muted onClick={() => onPick(undefined)}>No date</MenuItem>}
    </>
  );
}

/** The date, one click to change. With no date it is a faint calendar that shows on row hover. */
function DueChip({ due, onChange, done }: { due?: number; onChange: (d?: number) => void; done?: boolean }) {
  const late = !done && due !== undefined && due < 0;
  return (
    <Popover
      align="right"
      trigger={(toggle) => (
        <button
          onClick={toggle}
          aria-label="Due date"
          title={due === undefined ? "Add a date" : "Change the date"}
          className={cx(
            "inline-flex h-5 flex-none items-center gap-1 whitespace-nowrap rounded-full px-1.5 text-[11px] font-semibold hover:bg-mist",
            due === undefined ? "text-muted opacity-0 focus:opacity-100 group-hover:opacity-100"
              : done ? "text-muted" : late ? "text-danger" : due === 0 ? "text-brand" : "text-slate",
          )}
        >
          {due === undefined ? <CalendarDays size={13} strokeWidth={1.9} /> : late ? `${dueLabel(due)} · late` : dueLabel(due)}
        </button>
      )}
    >
      {(close) => <DueMenu due={due} onPick={(d) => { onChange(d); close(); }} />}
    </Popover>
  );
}

/** One to-do: tick, text (click to edit), the job if any, the date, delete on hover. */
export function TodoRow({ t, showWo = true }: { t: Todo; showWo?: boolean }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(t.text);
  const toggle = () => {
    const undo = patchTodo(t.id, { done: !t.done });
    if (!t.done) toast.show(`Done: ${t.text}`, undo);
  };
  const save = () => { setEditing(false); if (draft.trim() && draft !== t.text) patchTodo(t.id, { text: draft.trim() }); else setDraft(t.text); };
  return (
    <div className="group flex min-h-[36px] items-center gap-2.5 border-b border-line-row px-4 py-1.5 last:border-b-0 hover:bg-canvas">
      <TodoCheck done={t.done} onToggle={toggle} />
      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") { setDraft(t.text); setEditing(false); } }}
            className="h-6 w-full rounded-input border border-brand px-1.5 text-body focus:outline-none"
          />
        ) : (
          <span onClick={() => setEditing(true)} className={cx("cursor-text", t.done ? "text-muted line-through" : "text-ink")}>{t.text}</span>
        )}
      </div>
      {showWo && <JobChip wo={t.wo} onChange={(wo) => patchTodo(t.id, { wo })} />}
      <DueChip due={t.due} done={t.done} onChange={(due) => patchTodo(t.id, { due })} />
      <button
        aria-label="Delete"
        title="Delete"
        onClick={() => { const undo = removeTodo(t.id); toast.show("To-do deleted", undo); }}
        className="flex h-5 w-5 flex-none items-center justify-center rounded-full text-muted opacity-0 hover:bg-mist hover:text-ink focus:opacity-100 group-hover:opacity-100"
      >
        <X size={13} strokeWidth={2} />
      </button>
    </div>
  );
}

/** Add box: the text, then Job and Date to pick if wanted, and an Add button (Enter works too). */
export function AddRow({ inline }: { inline?: boolean }) {
  const me = usePersona();
  const toast = useToast();
  const [text, setText] = useState("");
  const [due, setDue] = useState<number | undefined>();
  const [wo, setWo] = useState<string | undefined>();
  const add = () => {
    if (!text.trim()) return;
    const undo = addTodo({ owner: me.initials, text: text.trim(), wo, due });
    toast.show("To-do added", undo);
    setText(""); setDue(undefined); setWo(undefined);
  };
  const pick = (on: boolean) => cx(
    "inline-flex h-control-sm flex-none items-center gap-1 rounded-full border px-2.5 text-small font-semibold hover:bg-mist",
    on ? "border-brand bg-brand-tint text-brand" : "border-line-strong text-slate",
  );
  return (
    <div className={cx("flex gap-2 border-b border-line px-4 py-3", inline ? "items-center" : "flex-col")}>
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") add(); }}
        placeholder="Add a to-do"
        className={cx("h-control w-full min-w-0 flex-none rounded-input border border-line-strong bg-surface px-2.5 text-body text-ink placeholder:text-muted focus:border-brand focus:outline-none", inline && "!flex-1")}
      />
      <div className="flex flex-none items-center gap-2">
        <Popover align={inline ? "right" : "left"} trigger={(toggle) => <button onClick={toggle} className={pick(!!wo)}><Briefcase size={13} strokeWidth={1.9} />{wo ?? "Job"}</button>}>
          {(close) => <JobList current={wo} onPick={(next) => { setWo(next); close(); }} />}
        </Popover>
        <Popover align={inline ? "right" : "left"} trigger={(toggle) => <button onClick={toggle} className={pick(due !== undefined)}><CalendarDays size={13} strokeWidth={1.9} />{due !== undefined ? dueLabel(due) : "Date"}</button>}>
          {(close) => <DueMenu due={due} onPick={(d) => { setDue(d); close(); }} />}
        </Popover>
        {!inline && <div className="flex-1" />}
        <Button variant="primary" size="sm" disabled={!text.trim()} onClick={add}>Add</Button>
      </div>
    </div>
  );
}

export const byDue = (a: Todo, b: Todo) => (a.due ?? 9999) - (b.due ?? 9999);

export function Hint({ children }: { children: ReactNode }) {
  return <div className="px-4 py-2.5 text-small text-muted">{children}</div>;
}
