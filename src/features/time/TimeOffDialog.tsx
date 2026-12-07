import { useEffect, useState } from "react";
import { Button, Dialog, Field, FilterChip, TextArea, toQuarter } from "@/ui";
import { FULL_DAY, OFF_TYPES, type DayOff, type Hours, type OffType } from "./week";

// Time off (D203): a type, hours (full day, half day or a number) and an optional note. It never clears the day's
// other time. Several days at once. Company holidays come from the super user's list and can't be changed here.

export function TimeOffDialog({ open, heads, off, offHours, offNotes, day, onSave, onRemove, onClose }: {
  open: boolean;
  heads: string[];
  off: DayOff[];
  offHours?: Hours[];
  offNotes?: string[];
  /** Opened from a day in the Time off row: that day, with what it has. */
  day?: number | null;
  onSave: (days: number[], type: OffType, hours: number, note: string) => void;
  onRemove: (day: number) => void;
  onClose: () => void;
}) {
  const existing = day != null && off[day] && off[day] !== "Hol" ? (off[day] as OffType) : null;
  const [type, setType] = useState<OffType>("Vacation");
  const [days, setDays] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [hours, setHours] = useState(String(FULL_DAY));
  const h = toQuarter(parseFloat(hours));
  const okHours = h > 0 && h <= 24;

  useEffect(() => {
    if (!open) return;
    setType(existing ?? "Vacation");
    setDays(day != null ? [day] : []);
    setNote(day != null ? offNotes?.[day] ?? "" : "");
    setHours(String((existing && offHours?.[day!]) || FULL_DAY));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (d: number) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={520}
      title={existing ? `Time off · ${heads[day!]}` : "Add time off"}
      footer={
        <>
          {existing && <Button variant="danger" className="mr-auto" onClick={() => onRemove(day!)}>Remove</Button>}
          <Button variant="neutral" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!days.length || !okHours} onClick={() => onSave(days, type, h, note.trim())}>
            {existing ? "Save" : days.length > 1 ? `Add ${days.length} days` : "Add time off"}
          </Button>
        </>
      }
    >
      <Field label="Type" required>
        <div className="flex flex-wrap gap-1.5">
          {OFF_TYPES.map((t) => <FilterChip key={t} active={type === t} onClick={() => setType(t)}>{t}</FilterChip>)}
        </div>
      </Field>
      <Field label="Days" required>
        <div className="flex flex-wrap gap-1.5">
          {heads.map((h, d) => {
            if (off[d] === "Hol") return <FilterChip key={h} dashed>{h} · company holiday</FilterChip>;
            return <FilterChip key={h} active={days.includes(d)} onClick={() => toggle(d)}>{h}{off[d] && d !== day ? ` · ${off[d]}` : ""}</FilterChip>;
          })}
        </div>
      </Field>
      <Field label={days.length > 1 ? "Hours each day" : "Hours"} required>
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip active={h === FULL_DAY} onClick={() => setHours(String(FULL_DAY))}>Full day · {FULL_DAY} h</FilterChip>
          <FilterChip active={h === FULL_DAY / 2} onClick={() => setHours(String(FULL_DAY / 2))}>Half day · {FULL_DAY / 2} h</FilterChip>
          <input
            inputMode="decimal"
            aria-label="Hours"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            onBlur={() => { if (okHours) setHours(String(h)); }}
            className="h-[30px] w-16 rounded-input border border-line-strong px-2 text-right font-semibold text-ink focus:border-brand focus:outline-none"
          />
          <span className="text-small text-muted">hours</span>
        </div>
      </Field>
      <Field label="Note (optional)">
        <TextArea value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Any details about this time off" />
      </Field>
    </Dialog>
  );
}
