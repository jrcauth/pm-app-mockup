import { useState } from "react";
import { findWO } from "@/mock/data";
import { Button, cx, QuickHours, useToast } from "@/ui";
import { PhoneCard, PhoneHeader } from "./Frame";
import { DAYS, fmtH, newId, PTO_DAYS, sum, TODAY, type Entry } from "./entries";

const RECENT = [
  { label: "E260412 Modeling", wo: "E260412", task: "Modeling", sub: "Equipment Model" },
  { label: "Queue Meeting", wo: "General", task: "Queue Meeting", sub: "Engineering" },
];

// Log time, day view: day strip, the day's entries, quick-add from recents + hour buttons, 48 px Log time.
export function LogDay({ entries, setEntries }: { entries: Entry[]; setEntries: (f: (e: Entry[]) => Entry[]) => void }) {
  const toast = useToast();
  const [day, setDay] = useState(TODAY);
  const [recent, setRecent] = useState(0);
  const [hours, setHours] = useState<number | undefined>();
  const [nudge, setNudge] = useState(false);
  const todays = entries.filter((e) => e.day === day);
  const isPTO = PTO_DAYS.includes(day);

  const log = () => {
    if (!hours) { setNudge(true); return; }
    const r = RECENT[recent];
    const e: Entry = { id: newId(), day, wo: r.wo, task: r.task, sub: r.sub, hours };
    setEntries((es) => [...es, e]);
    setHours(undefined);
    setNudge(false);
    toast.show(`Logged ${fmtH(hours)} h · ${r.label} · ${DAYS[day].label}`, () => setEntries((es) => es.filter((x) => x.id !== e.id)));
  };

  return (
    <>
      <PhoneHeader>
        <div className="flex items-baseline">
          <b className="text-page text-ink">{DAYS[day].label}</b>
          <b className="ml-auto text-ink">{isPTO ? "PTO" : `${fmtH(sum(todays))} h`}</b>
        </div>
        <div className="grid grid-cols-5 gap-1.5 text-center text-small">
          {DAYS.map((d, i) => {
            const h = sum(entries.filter((e) => e.day === i));
            const pto = PTO_DAYS.includes(i);
            const on = i === day;
            return (
              <button
                key={i}
                type="button"
                onClick={() => setDay(i)}
                className={cx(
                  "rounded-input py-[5px]",
                  on ? "bg-brand font-bold text-white" : pto ? "text-muted hover:bg-mist" : h ? "bg-sunken text-ink hover:bg-mist" : "border border-dashed border-line-strong text-muted hover:bg-mist",
                )}
              >
                {d.k} {pto ? "PTO" : h ? fmtH(h) : ""}
              </button>
            );
          })}
        </div>
      </PhoneHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
        {isPTO && (
          <PhoneCard className="gap-0.5">
            <b className="text-ink">Time off · PTO</b>
            <span className="text-small">8 h off available hours. Nothing to log.</span>
          </PhoneCard>
        )}
        {!isPTO && todays.length === 0 && (
          <PhoneCard className="items-center border-dashed border-line-strong text-muted">Nothing logged yet</PhoneCard>
        )}
        {todays.map((e) => (
          <PhoneCard key={e.id} className="gap-0.5">
            <div className="flex">
              <b className="text-ink">{e.wo === "General" ? `General · ${e.task}` : `${e.wo} · ${findWO(e.wo)?.type ?? ""}`}</b>
              <b className="ml-auto text-ink">{fmtH(e.hours)}</b>
            </div>
            <span className="text-small">
              {e.wo === "General" ? e.sub : `${e.task} › ${e.sub}`}
              {e.note && ` · “${e.note}”`}
            </span>
          </PhoneCard>
        ))}

        <PhoneCard className="mt-1.5 gap-2.5">
          <span className="label-caps">Quick add · recent</span>
          <div className="flex flex-wrap gap-1.5">
            {RECENT.map((r, i) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setRecent(i)}
                className={cx(
                  "h-8 rounded-full border px-3 text-small",
                  i === recent ? "border-brand bg-brand-tint font-semibold text-brand" : "border-line-strong bg-surface text-body hover:bg-mist",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <QuickHours value={hours} onChange={(h) => { setHours(h); setNudge(false); }} options={[0.25, 0.5, 1, 2, 4]} />
          {nudge && <span className="text-small text-danger">Pick the hours first.</span>}
        </PhoneCard>
      </div>

      <div className="flex-none border-t border-line bg-surface px-4 pb-3 pt-3">
        <Button variant="primary" onClick={log} className="!h-12 w-full !text-[15px]">
          + Log time{hours ? ` · ${fmtH(hours)} h` : ""}
        </Button>
      </div>
    </>
  );
}
