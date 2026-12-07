// My to-dos (idea under review, 12/4): a private list that drops down from the To-dos button in the green
// bar. That is the only place it lives: no page, no menu tab, nothing on Home or the WO page.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronRight, ListChecks, Lock, Maximize2 } from "lucide-react";
import { usePersona } from "@/app/mockup";
import { cx } from "@/ui";
import { BUCKETS, bucketOf } from "./dates";
import { AddRow, Hint, TodoRow, byDue } from "./parts";
import { useMyTodos, type Todo } from "./store";

/** The grouped list, shared by the dropdown and the full-screen page. */
export function TodoList({ list, done }: { list: Todo[]; done: Todo[] }) {
  const [showDone, setShowDone] = useState(false);
  return (
    <>
            {BUCKETS.map((b) => {
              const rows = list.filter((t) => bucketOf(t.due) === b);
              if (!rows.length) return null;
              return (
                <div key={b}>
                  <div className="flex items-center gap-2 border-b border-line bg-canvas px-4 py-1.5">
                    <span className={cx("label-caps", b === "Overdue" && "!text-danger", b === "Today" && "!text-brand")}>{b}</span>
                    <span className="text-small text-muted">{rows.length}</span>
                  </div>
                  {rows.map((t) => <TodoRow key={t.id} t={t} />)}
                </div>
              );
            })}
            {!list.length && <Hint>Nothing open.</Hint>}
            {done.length > 0 && (
              <>
                <button onClick={() => setShowDone((o) => !o)} className="flex w-full items-center gap-1.5 border-t border-line px-4 py-2 text-left text-small text-muted hover:text-ink">
                  <ChevronRight size={13} strokeWidth={2} className={cx("transition-transform", showDone && "rotate-90")} />
                  Done · {done.length}
                </button>
                {showDone && done.map((t) => <TodoRow key={t.id} t={t} />)}
              </>
            )}
    </>
  );
}

export function TodoButton() {
  const me = usePersona();
  const mine = useMyTodos(me.initials);
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("todos") === "open");
  const nav = useNavigate();
  const onPage = useLocation().pathname === "/todos";
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", out);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); window.removeEventListener("keydown", esc); };
  }, [open]);

  const list = mine.filter((t) => !t.done).sort(byDue);
  const done = mine.filter((t) => t.done);
  // The count is what is due today or late, so the button only speaks up when something needs you.
  const due = list.filter((t) => t.due !== undefined && t.due <= 0).length;

  return (
    <div ref={ref} className="relative flex-none">
      <button
        onClick={() => (onPage ? undefined : setOpen((o) => !o))}
        title="My to-dos (only you see them)"
        className={cx("inline-flex h-control items-center gap-1.5 rounded-full px-3 font-semibold text-white", open || onPage ? "bg-white/25" : "hover:bg-white/10")}
      >
        <ListChecks size={17} strokeWidth={1.9} />
        To-dos
        {due > 0 && (
          <span className="h-[18px] min-w-[18px] rounded-full bg-white px-[5px] text-center text-label leading-[18px] tracking-normal text-brand">{due}</span>
        )}
      </button>

      {open && !onPage && (
        <div className="absolute right-0 top-full z-30 mt-2 flex max-h-[calc(100vh-110px)] w-[500px] max-w-[94vw] flex-col rounded-card border border-line bg-surface shadow-dialog">
          <div className="flex items-center gap-2 px-4 pb-1 pt-3">
            <h2 className="m-0 text-section text-ink">My to-dos</h2>
            <span className="inline-flex items-center gap-1 text-small text-muted"><Lock size={12} strokeWidth={2} />only you see these</span>
            <button onClick={() => { setOpen(false); nav("/todos"); }} title="Open full screen" className="ml-auto inline-flex h-control-sm items-center gap-1.5 rounded-full px-2 text-small font-semibold text-brand hover:bg-mist">
              <Maximize2 size={13} strokeWidth={2} />Full screen
            </button>
          </div>
          <AddRow />
          <div className="min-h-0 flex-1 overflow-y-auto rounded-b-card">
            <TodoList list={list} done={done} />
          </div>
        </div>
      )}
    </div>
  );
}
