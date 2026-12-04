import { useEffect, useState } from "react";
import { Button, Dialog, Field, FilterChip, TextArea } from "@/ui";
import { OFF_TYPES, type DayOff, type OffType } from "./week";

// Time off (C5, D80): a whole day with a type and an optional note, as in the old tracker; no hours.
// Several days at once. Company holidays come from the super user's list and can't be changed here.

export function TimeOffDialog({ open, heads, off, offNotes, day, onSave, onRemove, onClose }: {
  open: boolean;
  heads: string[];
  off: DayOff[];
  offNotes?: string[];
  /** Opened from a day in the Time off row: that day, with what it has. */
  day?: number | null;
  onSave: (days: number[], type: OffType, note: string) => void;
  onRemove: (day: number) => void;
  onClose: () => void;
}) {
  const existing = day != null && off[day] && off[day] !== "Hol" ? (off[day] as OffType) : null;
  const [type, setType] = useState<OffType>("Vacation");
  const [days, setDays] = useState<number[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setType(existing ?? "Vacation");
    setDays(day != null ? [day] : []);
    setNote(day != null ? offNotes?.[day] ?? "" : "");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (d: number) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={520}
      title={existing ? `Time off · ${heads[day!]}` : "Add time off"}
      subtitle={<span className="text-small text-muted">A whole day with no hours. Remote marks a day you worked remotely; you still log your hours.</span>}
      footer={
        <>
          {existing && <Button variant="danger" className="mr-auto" onClick={() => onRemove(day!)}>Remove</Button>}
          <Button variant="neutral" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!days.length} onClick={() => onSave(days, type, note.trim())}>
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
      <Field label="Note (optional)">
        <TextArea value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Any details about this time off" />
      </Field>
    </Dialog>
  );
}
