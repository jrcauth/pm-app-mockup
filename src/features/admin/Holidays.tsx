import { useState } from "react";
import { HOLIDAYS } from "@/mock/data";
import { Button, cx, TextInput, useToast } from "@/ui";
import { ListCard } from "./GridTable";

export type Holiday = (typeof HOLIDAYS)[number];

const TODAY = new Date(2026, 11, 2); // mock-up date
const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const parse = (s: string) => new Date(s);

// Holidays (E3): applied to everyone, nobody logs them, each takes 8 h off available hours.
export function HolidaysTab({ holidays, setHolidays }: { holidays: Holiday[]; setHolidays: (f: (h: Holiday[]) => Holiday[]) => void }) {
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);

  const add = () => {
    if (!date || !name.trim()) { setTried(true); return; }
    const [y, m, d] = date.split("-").map(Number);
    const when = new Date(y, m - 1, d);
    const h: Holiday = { date: fmt(when), name: name.trim(), past: when < TODAY };
    setHolidays((hs) => [...hs, h].sort((a, b) => parse(a.date).getTime() - parse(b.date).getTime()));
    toast.show(`Added ${h.name} · 8 h off for everyone`, () => setHolidays((hs) => hs.filter((x) => x !== h)));
    setDate(""); setName(""); setTried(false); setAdding(false);
  };

  return (
    <div className="flex flex-wrap items-start gap-4">
      <ListCard
        title="Company holidays"
        className="w-[520px] max-w-full"
        action={!adding && <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>+ Add holiday</Button>}
      >
        {holidays.map((h) => (
          <div key={h.date + h.name} className={cx("grid min-h-[34px] items-center gap-2.5 border-b border-line-row px-4", h.past ? "text-muted" : "text-ink")} style={{ gridTemplateColumns: "120px minmax(0,1fr) 60px" }}>
            <b>{h.date}</b>
            <span>{h.name}</span>
            <span className="text-right text-small text-muted">{h.past ? "past" : ""}</span>
          </div>
        ))}
        {adding && (
          <form
            onSubmit={(e) => { e.preventDefault(); add(); }}
            className="grid items-center gap-2.5 bg-canvas px-4 py-2.5"
            style={{ gridTemplateColumns: "150px minmax(0,1fr) auto auto" }}
          >
            <TextInput type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} invalid={tried && !date} autoFocus />
            <TextInput placeholder="Holiday name" aria-label="Holiday name" value={name} onChange={(e) => setName(e.target.value)} invalid={tried && !name.trim()} />
            <Button type="submit" size="sm" variant="primary">Add</Button>
            <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setTried(false); }}>Cancel</Button>
          </form>
        )}
      </ListCard>
      <div className="min-w-[240px] max-w-[380px] flex-1 text-small leading-[1.55]">
        Holidays are added for everyone automatically. Nobody logs them, and each one takes 8 h off available hours that week.
      </div>
    </div>
  );
}
