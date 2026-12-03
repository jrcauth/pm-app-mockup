import { useState } from "react";
import { customerSite, prioritised } from "@/mock/data";
import { Avatar, cx, holderTone, StatusPill, TypeTag, useToast } from "@/ui";
import { PhoneCard, PhoneHeader, PhoneNextStep } from "./Frame";
import { AVAILABLE, sum, type Entry } from "./entries";

const ME = "MK"; // the phone views show the engineer persona

// My work on a phone: pace bar, Your move cards with 44 px next-step, then what waits on others.
export function MyWork({ entries }: { entries: Entry[] }) {
  const toast = useToast();
  const [moved, setMoved] = useState<string[]>([]);
  const mine = prioritised().filter((w) => w.eng === ME);
  const yourMove = mine.filter((w) => w.holder === "Urban" && w.next && !moved.includes(w.wo));
  const waiting = mine.filter((w) => w.holder !== "Urban");

  const logged = sum(entries);
  const wo = sum(entries.filter((e) => e.wo !== "General"));
  const general = logged - wo;
  const pct = (n: number) => `${Math.min(100, (n / AVAILABLE) * 100)}%`;

  return (
    <>
      <PhoneHeader>
        <div className="flex items-center">
          <b className="text-page text-ink">My work</b>
          <span className="ml-auto"><Avatar initials={ME} size={30} /></span>
        </div>
        <div className="flex items-center gap-2.5" title={`Work orders ${wo} · General ${general}`}>
          <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-sunken">
            <i style={{ width: pct(wo), background: "var(--chart-1)" }} />
            <i style={{ width: pct(general), background: "var(--chart-5)" }} />
          </div>
          <b className="text-small text-ink">{logged} / {AVAILABLE} h</b>
        </div>
      </PhoneHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto p-3">
        <span className="label-caps">Your move · {yourMove.length}</span>
        {yourMove.length === 0 && <PhoneCard className="items-center border-dashed border-line-strong text-muted">Nothing waiting on you.</PhoneCard>}
        {yourMove.map((w) => (
          <PhoneCard key={w.wo} className="gap-2">
            <div className="flex items-center gap-2">
              <b className="text-ink">{w.wo}</b>
              <TypeTag type={w.type} />
              <span className={cx("ml-auto text-small", w.dueLate ? "font-bold text-danger" : "")}>due {w.due}</span>
            </div>
            <span className="text-ink">{customerSite(w)}</span>
            <div className="flex items-center gap-2">
              <StatusPill status={w.status} holder={w.holder} />
              <span className="text-small text-muted">{w.days} d</span>
            </div>
            <PhoneNextStep
              label={w.next}
              onClick={() => {
                setMoved((m) => [...m, w.wo]);
                toast.show(`Moved ${w.wo} to ${w.next}`, () => setMoved((m) => m.filter((x) => x !== w.wo)));
              }}
            />
          </PhoneCard>
        ))}

        <span className="label-caps mt-1">Waiting on others · {waiting.length}</span>
        {waiting.map((w) => {
          const t = holderTone(w.holder);
          return (
            <PhoneCard key={w.wo} className="flex-row items-center gap-2">
              <b className="text-ink">{w.wo}</b>
              <span className="ellipsis text-small text-muted">{w.site}</span>
              <span className="ml-auto h-5 flex-none whitespace-nowrap rounded-full px-2 text-label font-semibold leading-5 tracking-normal" style={{ background: t.bg, color: t.fg }}>
                {w.holder} · {w.days} d
              </span>
            </PhoneCard>
          );
        })}
      </div>
    </>
  );
}
