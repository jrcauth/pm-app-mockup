import type { WorkOrder } from "@/mock/data";
import { useActions } from "@/app/actions";
import { MetaPair, NextStepButton, PanelSection, PeekPanel, StageTrack, TypeTag } from "@/ui";
import { personName } from "./data";
import { NotesFeed } from "./NotesFeed";
import { StatusPicker } from "./StatusPicker";

/** Header meta shared by the peek panel and the WO page. */
export function woMeta(w: WorkOrder & { priority?: string }) {
  return [
    { k: "Engineer", v: w.eng ? personName(w.eng) : "Unassigned" },
    { k: "QC", v: w.qc ? personName(w.qc) : "—" },
    { k: "Client due", v: w.due, danger: w.dueLate },
    { k: "Priority", v: `#${w.priority ?? "—"}` },
    { k: "Hours", v: `${w.hours} h` },
    { k: "In status", v: `${w.days} d`, danger: w.days > 14 },
  ];
}

// Peek panel: 420 px, right of the list (README §2). Open ↗ or double-click the row goes to the WO page.
export function WOPeek({ w, onClose, onOpen }: { w: WorkOrder & { priority?: string }; onClose: () => void; onOpen: () => void }) {
  const { moveNext } = useActions();
  const held = w.flag === "hold";
  return (
    <PeekPanel
      onClose={onClose}
      header={
        <>
          <div className="flex items-center gap-2">
            <b className="text-[17px] text-ink">{w.wo}</b>
            <TypeTag type={w.type} />
            <button onClick={onOpen} className="ml-auto text-small font-semibold text-brand hover:text-brand-dark">Open ↗</button>
          </div>
          <span className="text-ink">{w.customer} — {w.site}</span>
          <div className="flex items-center gap-2">
            <StatusPicker w={w} />
            {w.next && !held && <NextStepButton primary label={w.next} onClick={() => moveNext(w)} />}
          </div>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3 border-b border-line px-4 py-3.5">
        {woMeta(w).map((m) => <MetaPair key={m.k} k={m.k} v={m.v} tone={m.danger ? "danger" : undefined} />)}
      </div>
      <PanelSection title="Stages">
        <StageTrack stages={w.stages} labelled />
      </PanelSection>
      <PanelSection title="Notes">
        <NotesFeed w={w} />
      </PanelSection>
    </PeekPanel>
  );
}
