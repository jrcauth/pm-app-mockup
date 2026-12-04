import type { WorkOrder } from "@/mock/data";
import { useActions } from "@/app/actions";
import { Button, Flag, NextStepButton, PanelSection, PeekPanel, StageTrack, TypeTag } from "@/ui";
import { personName } from "./data";
import { HoldMenu, InlineField, useCan, WOFacts } from "./Editors";
import { FIELDS, fieldValue, isLocked, neededBy, showsOn, useFieldEdits } from "./fields";
import { NotesFeed } from "./NotesFeed";
import { StatusPicker } from "./StatusPicker";

/** Header meta shared by the peek panel and the WO page (read-only text; WOFacts is the editable version). */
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

// Peek panel: 420 px, right of the list. The same quick edits as the list (status, engineer, QC, due, hold),
// plus a comment and any missing field. Everything else shows read-only; Open ↗ for the full page (D180).
export function WOPeek({ w, onClose, onOpen }: { w: WorkOrder & { priority?: string }; onClose: () => void; onOpen: () => void }) {
  const { moveNext } = useActions();
  const can = useCan();
  const e = useFieldEdits();
  const held = w.flag === "hold";
  const locked = isLocked(w);
  const missing = FIELDS.filter((f) => showsOn(f, w) && neededBy(w, f.key) && !fieldValue(w, f.key, e));
  const facts = FIELDS.filter((f) => showsOn(f, w) && ["contact", "plannedDeploy", "actualDeploy", "actualPickup", "studyLength"].includes(f.key));
  return (
    <PeekPanel
      onClose={onClose}
      header={
        <>
          <div className="flex items-center gap-2">
            <b className="text-[17px] text-ink">{w.wo}</b>
            <TypeTag type={w.type} />
            {held && <Flag kind="hold">ON HOLD</Flag>}
            <button onClick={onOpen} className="ml-auto text-small font-semibold text-brand hover:text-brand-dark">Open ↗</button>
          </div>
          <span className="text-ink">{w.customer} — {w.site}</span>
          <div className="flex items-center gap-2">
            <StatusPicker w={w} />
            {w.next && !held && <NextStepButton primary label={w.next} onClick={() => moveNext(w)} />}
            {can.fields && !locked && (
              <span className="ml-auto">
                <HoldMenu w={w} trigger={(t) => <Button size="sm" onClick={t}>{held ? "Take off hold" : "Put on hold"}</Button>} />
              </span>
            )}
          </div>
        </>
      }
    >
      <div className="border-b border-line px-4 py-3.5">
        <WOFacts w={w} cols={3} />
      </div>
      {missing.length > 0 && can.fields && !locked && (
        <PanelSection title="Missing">
          <div className="flex flex-col gap-1.5">
            {missing.map((f) => (
              <div key={f.key} className="grid grid-cols-[120px_minmax(0,1fr)] items-baseline gap-2">
                <span className="text-small text-muted">{f.label}</span>
                <InlineField w={w} k={f.key} value="" needed={neededBy(w, f.key)} />
              </div>
            ))}
          </div>
        </PanelSection>
      )}
      <PanelSection title="Stages">
        <StageTrack stages={w.stages} labelled />
      </PanelSection>
      <PanelSection title="Job">
        <p className="m-0 mb-2 leading-normal text-ink">{fieldValue(w, "scope", e)}</p>
        <div className="flex flex-col gap-1 text-small">
          {facts.map((f) => (
            <div key={f.key} className="grid grid-cols-[120px_minmax(0,1fr)] gap-2">
              <span className="text-muted">{f.label}</span>
              <span className="text-ink">{fieldValue(w, f.key, e) || "—"}</span>
            </div>
          ))}
        </div>
      </PanelSection>
      <PanelSection title="Notes">
        <NotesFeed w={w} />
      </PanelSection>
    </PeekPanel>
  );
}
