import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Dialog, Field, QuickHours, TextArea, TextInput, cx, fmtHours, toQuarter } from "@/ui";
import type { Hours } from "./week";

// Three ways to write an entry's note, for review. Notes are optional on WO time and required on General (C1, N5).
// A: a small pop-up next to the cell after you type hours. B: an entry box per cell (hours + note), like the old
// tracker's form. C: a note line that opens under the row you are working in.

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

// ---------- A: pop-up next to the cell ----------
export function NotePopover({ cellSelector, info, initial, onSave, onCancel }: {
  /** CSS selector of the cell it opens beside. */
  cellSelector: string;
  info: EntryInfo;
  /** Text to start with (the note, plus a letter typed in the cell). */
  initial: string;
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

  useLayoutEffect(() => {
    const el = document.querySelector(cellSelector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const W = 380, H = 190;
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
      <div className="flex items-baseline gap-1.5 text-small">
        <b className="text-ink">{info.day}</b><span className="text-muted">·</span>
        <b className="text-ink">{info.where}</b>
        <span className="ellipsis text-ink">{info.what}</span>
        <span className="ml-auto flex-none text-muted">{fmtHours(info.hours) || "0"} h</span>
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

// ---------- B: the entry box ----------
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
      if (el) { el.focus(); if (letter) el.setSelectionRange(el.value.length, el.value.length); }
    }, 0);
  }, [open, info.day, info.where, info.what]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = parseFloat(hours);
  const h: Hours = hours.trim() === "" || isNaN(n) || n <= 0 ? "" : toQuarter(n);
  const ok = h === "" || !info.required || !!note.trim();
  const save = (step?: -1 | 1) => { if (ok) onSave(h, note.trim(), step); else setTried(true); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (e.target === hoursRef.current) noteRef.current?.focus(); else save(); }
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
          <div className="flex flex-wrap items-center gap-2.5">
            <TextInput ref={hoursRef} inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} className="!w-24 text-right font-semibold" />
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
        <span className="text-small text-muted">Enter saves · ‹ › save and move to the day before or after · Esc closes</span>
      </div>
    </Dialog>
  );
}

// ---------- C: the note line under the row ----------
export function NoteUnderRow({ info, inputRef, onChange, onDone }: {
  info: EntryInfo;
  inputRef: React.RefObject<HTMLInputElement>;
  onChange: (note: string) => void;
  /** Enter or Esc: back to the hours. */
  onDone: () => void;
}) {
  const missing = info.required && typeof info.hours === "number" && info.hours > 0 && !info.note.trim();
  return (
    <div className="flex items-center gap-3 border-b border-line-row bg-selected py-2 pl-7 pr-3.5">
      <span className="flex-none text-small text-ink">
        Note for <b>{info.day}</b> · {fmtHours(info.hours) || "0"} h
      </span>
      <input
        ref={inputRef}
        value={info.note}
        maxLength={500}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); onDone(); } }}
        placeholder={info.required ? "What was this time for?" : "What did you work on? (optional)"}
        className={cx(
          "h-control min-w-0 flex-1 rounded-input border bg-surface px-3 text-ink placeholder:text-muted focus:border-[1.5px] focus:border-brand focus:outline-none",
          missing ? "border-[color:var(--wheat-border)] bg-wheat" : "border-line",
        )}
      />
      <span className="flex-none text-small text-muted"><Need required={info.required} /> · Enter back to the hours</span>
    </div>
  );
}
