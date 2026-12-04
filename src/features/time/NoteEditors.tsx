import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus } from "lucide-react";
import { Button, cx, fmtHours, toQuarter } from "@/ui";
import type { Hours } from "./week";

// The note pop-up (D186): a small box next to the cell after you type hours, with − / + to nudge the hours by a
// quarter. Notes are optional on WO time and required on General (C1, N5).

export interface EntryInfo {
  /** "Wed 2" */
  day: string;
  /** "E260412" or "General" */
  where: string;
  /** Sub-task, or the Task when there is none. */
  what: string;
  hours: Hours;
  note: string;
  /** General time: a note is required. */
  required: boolean;
}

const Need = ({ required }: { required: boolean }) =>
  required ? <span className="font-semibold text-[color:var(--holder-customer-fg)]">Required on General time</span> : <span>Optional</span>;

const STEP = 0.25;
const MAX = 24;

const StepBtn = ({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    disabled={disabled}
    // Keep the cursor in the note while stepping.
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-line text-slate hover:border-brand hover:text-brand disabled:pointer-events-none disabled:opacity-30"
  >
    {children}
  </button>
);

export function NotePopover({ cellSelector, info, initial, onHours, onSave, onCancel }: {
  /** CSS selector of the cell it opens beside. */
  cellSelector: string;
  info: EntryInfo;
  /** Text to start with (the note, plus a letter typed in the cell). */
  initial: string;
  /** − / + on the hours: the cell changes as you click. */
  onHours: (h: Hours) => void;
  onSave: (note: string) => void;
  /** Esc. On a fresh General entry the caller takes the hours back off. */
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial);
  const [tried, setTried] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const ok = !info.required || !!text.trim();
  const h = typeof info.hours === "number" ? info.hours : 0;
  const step = (by: number) => onHours(toQuarter(Math.min(MAX, Math.max(STEP, h + by))));

  useLayoutEffect(() => {
    const el = document.querySelector(cellSelector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const W = 380, H = 200;
    const left = Math.max(12, Math.min(r.right - W, window.innerWidth - W - 12));
    const top = r.bottom + 8 + H > window.innerHeight ? r.top - H - 8 : r.bottom + 8;
    setPos({ top, left });
  }, [cellSelector]);
  useEffect(() => {
    const el = area.current;
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  }, [pos]);

  const save = () => { if (ok) onSave(text.trim()); else setTried(true); };
  // A click outside saves what is there, if it can.
  useEffect(() => {
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) save(); };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  });

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); }
    if (e.key === "Escape") { e.preventDefault(); onCancel(); }
    // Alt+↑ / Alt+↓ step the hours from the keyboard.
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); step(e.key === "ArrowUp" ? STEP : -STEP); }
  };
  if (!pos) return null;
  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-label="Note"
      style={{ position: "fixed", top: pos.top, left: pos.left, width: 380 }}
      className="z-40 flex flex-col gap-2 rounded-card border border-line-strong bg-surface p-3 shadow-dialog"
    >
      <div className="flex items-center gap-1.5 text-small">
        <b className="text-ink">{info.day}</b><span className="text-muted">·</span>
        <b className="text-ink">{info.where}</b>
        <span className="ellipsis text-ink">{info.what}</span>
        <span className="ml-auto flex flex-none items-center gap-1.5">
          <StepBtn label="Quarter hour less (Alt+↓)" disabled={h <= STEP} onClick={() => step(-STEP)}><Minus size={13} strokeWidth={2.25} /></StepBtn>
          <b data-hours className="num w-11 text-center text-ink">{fmtHours(info.hours) || "0"} h</b>
          <StepBtn label="Quarter hour more (Alt+↑)" disabled={h >= MAX} onClick={() => step(STEP)}><Plus size={13} strokeWidth={2.25} /></StepBtn>
        </span>
      </div>
      <textarea
        ref={area}
        rows={3}
        maxLength={500}
        value={text}
        onChange={(e) => { setText(e.target.value); setTried(false); }}
        onKeyDown={onKey}
        placeholder={info.required ? "What was this time for?" : "What did you work on? (optional)"}
        className={cx(
          "w-full resize-none rounded-input border px-2.5 py-2 text-ink placeholder:text-muted focus:border-[1.5px] focus:border-brand focus:outline-none",
          tried ? "border-danger" : "border-line",
        )}
      />
      <div className="flex items-center gap-2 text-small text-muted">
        <Need required={info.required} />
        <span className="ml-auto">Esc {info.required && !initial ? "removes the hours" : "cancels"}</span>
        <Button size="sm" variant={text.trim() || info.required ? "primary" : "neutral"} onClick={save}>
          {text.trim() || info.required ? "Save · Enter" : "Skip · Enter"}
        </Button>
      </div>
    </div>,
    document.body,
  );
}
