import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { Button, Dialog, Field, QuickHours, TextArea, TextInput, cx, fmtHours, toQuarter } from "@/ui";
import type { Hours } from "./week";

// The entry box (D189): click a cell (or type in it) and a box opens with that entry's hours and note, like the old
// tracker's form. − / + step the hours by a quarter; ‹ › save and move to the day before or after.
// Notes are optional on WO time and required on General (C1, N5).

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

const STEP = 0.25;
const MAX = 24;

const StepBtn = ({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    disabled={disabled}
    onClick={onClick}
    className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-line-strong text-slate hover:border-brand hover:text-brand disabled:pointer-events-none disabled:opacity-30"
  >
    {children}
  </button>
);

export function EntryDialog({ open, info, title, startKey, canPrev, canNext, onSave, onClose }: {
  open: boolean;
  info: EntryInfo;
  /** WO and customer, or "General". */
  title: string;
  /** A key typed on the cell: a digit starts the hours, a letter starts the note. */
  startKey?: string;
  canPrev: boolean;
  canNext: boolean;
  /** Saves; step moves to the day before or after (and saves first). */
  onSave: (hours: Hours, note: string, step?: -1 | 1) => void;
  onClose: () => void;
}) {
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const hoursRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    const digit = !!startKey && /[0-9.]/.test(startKey);
    const letter = !!startKey && !digit;
    setHours(digit ? startKey! : fmtHours(info.hours));
    setNote(letter ? `${info.note ? `${info.note} ` : ""}${startKey}` : info.note);
    setTried(false);
    setTimeout(() => {
      const el = letter ? noteRef.current : hoursRef.current;
      if (!el) return;
      el.focus();
      if (letter) el.setSelectionRange(el.value.length, el.value.length);
      else if (!digit) (el as HTMLInputElement).select();
    }, 0);
  }, [open, info.day, info.where, info.what]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = parseFloat(hours);
  const h: Hours = hours.trim() === "" || isNaN(n) || n <= 0 ? "" : toQuarter(n);
  const cur = typeof h === "number" ? h : 0;
  const step = (by: number) => setHours(String(toQuarter(Math.min(MAX, Math.max(STEP, cur + by)))));
  const ok = h === "" || !info.required || !!note.trim();
  const save = (move?: -1 | 1) => { if (ok) onSave(h, note.trim(), move); else { setTried(true); noteRef.current?.focus(); } };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (e.target === hoursRef.current) noteRef.current?.focus(); else save(); }
    // Alt+↑ / Alt+↓ step the hours from anywhere in the box.
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); step(e.key === "ArrowUp" ? STEP : -STEP); }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={500}
      title={
        <span className="flex items-center gap-2">
          <button type="button" aria-label="Day before" disabled={!canPrev} onClick={() => save(-1)} className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-slate hover:bg-mist disabled:opacity-30">
            <ChevronLeft size={15} />
          </button>
          <span>{info.day}</span>
          <button type="button" aria-label="Day after" disabled={!canNext} onClick={() => save(1)} className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-slate hover:bg-mist disabled:opacity-30">
            <ChevronRight size={15} />
          </button>
          <span className="ml-1 ellipsis text-[15px] font-semibold text-ink">{title}</span>
        </span>
      }
      subtitle={<span className="text-ink">{info.what}</span>}
      footer={
        <>
          {info.hours !== "" && <Button variant="danger" className="mr-auto" onClick={() => onSave("", "")}>Clear entry</Button>}
          <Button variant="neutral" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => save()}>Save</Button>
        </>
      }
    >
      <div onKeyDown={onKey} className="flex flex-col gap-3.5">
        <Field label="Hours" required>
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <StepBtn label="Quarter hour less (Alt+↓)" disabled={cur <= STEP} onClick={() => step(-STEP)}><Minus size={16} strokeWidth={2.25} /></StepBtn>
              <TextInput ref={hoursRef} inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} className="!w-20 text-center font-semibold" />
              <StepBtn label="Quarter hour more (Alt+↑)" disabled={cur >= MAX} onClick={() => step(STEP)}><Plus size={16} strokeWidth={2.25} /></StepBtn>
            </div>
            <QuickHours value={typeof h === "number" ? h : undefined} onChange={(v) => { setHours(String(v)); noteRef.current?.focus(); }} />
          </div>
        </Field>
        <Field label={info.required ? "Note" : "Note (optional)"} required={info.required}>
          <TextArea
            ref={noteRef}
            value={note}
            maxLength={500}
            onChange={(e) => { setNote(e.target.value); setTried(false); }}
            placeholder={info.required ? "What was this time for?" : "What did you work on? A few words help later"}
            className={cx(tried && "!border-danger")}
          />
        </Field>
        <span className="text-small text-muted">
          {info.required ? "A note is required on General time. " : ""}Enter saves · − + or Alt+↑↓ change the hours by a quarter · ‹ › save and move a day · Esc closes
        </span>
      </div>
    </Dialog>
  );
}
