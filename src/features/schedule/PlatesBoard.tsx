import { useState } from "react";
import { useActions } from "@/app/actions";
import { Avatar, NextStepButton, StatusPill, TypeTag, cx, useToast } from "@/ui";
import { patchWO } from "@/features/work-order/store";
import { EngineerLoad } from "./ScheduleTable";
import type { Group } from "./model";

// By engineer, as columns: one column per engineer with their jobs in priority order.
// Drag a card to another column to reassign it (with Undo). Click to peek, double-click to open.
export function PlatesBoard({ groups, sel, onSelect, onOpen }: {
  groups: Group[];
  sel: string | null;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const toast = useToast();
  const { moveNext } = useActions();
  const [over, setOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const drop = (to: Group) => {
    const id = dragging;
    setDragging(null);
    setOver(null);
    if (!id) return;
    const from = groups.find((g) => g.rows.some((w) => w.wo === id));
    if (!from || from.key === to.key) return;
    const undo = patchWO(id, { eng: to.key });
    toast.show(to.key ? `Reassigned ${id} to ${to.label}` : `Unassigned ${id}`, undo);
  };

  return (
    <div className="flex items-start gap-3 pb-1">
      {groups.map((g) => (
        <section
          key={g.key || "unassigned"}
          onDragOver={(e) => { if (dragging) { e.preventDefault(); setOver(g.key); } }}
          onDragLeave={() => setOver((o) => (o === g.key ? null : o))}
          onDrop={(e) => { e.preventDefault(); drop(g); }}
          className={cx(
            "flex min-w-[220px] flex-1 flex-col rounded-card border",
            g.key ? "border-line bg-canvas" : "border-dashed border-line-strong bg-canvas",
            over === g.key && "border-brand bg-brand-tint",
          )}
        >
          <header className="sticky top-0 z-[2] flex flex-col gap-1.5 rounded-t-card border-b border-line bg-canvas px-3 py-2.5">
            <div className="flex items-center gap-2">
              {g.initials ? <Avatar initials={g.initials} size={24} /> : <Avatar size={24} title="Unassigned" />}
              <b className="text-ink">{g.label}</b>
              <span className="ml-auto text-small font-semibold text-muted">{g.rows.length}</span>
            </div>
            <EngineerLoad g={g} compact />
          </header>
          <div className="flex min-h-[60px] flex-col gap-1.5 p-2">
            {g.rows.map((w) => {
              const held = w.flag === "hold";
              return (
                <article
                  key={w.wo}
                  draggable
                  onDragStart={(e) => { setDragging(w.wo); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", w.wo); }}
                  onDragEnd={() => { setDragging(null); setOver(null); }}
                  onClick={() => onSelect(w.wo)}
                  onDoubleClick={() => onOpen(w.wo)}
                  className={cx(
                    "flex cursor-grab flex-col gap-1 rounded-input border bg-surface px-2.5 py-2 hover:border-line-strong",
                    w.wo === sel ? "border-brand shadow-[inset_2px_0_0_var(--usg-green)]" : "border-line",
                    held && "opacity-70",
                    dragging === w.wo && "opacity-40",
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 text-small text-muted">{w.priority}</span>
                    <b className="text-ink">{w.wo}</b>
                    <TypeTag type={w.type} />
                    <span className={cx("ml-auto whitespace-nowrap text-small", w.dueLate ? "font-bold text-danger" : "text-muted")}>{w.due}</span>
                  </div>
                  <span className="truncate pl-[26px] text-small text-body">{w.customer} — {w.site}</span>
                  <div className="flex items-center gap-1.5 pl-[26px]">
                    <StatusPill status={w.status} holder={w.holder} />
                    <span className={cx("flex-none text-small", w.days > 14 ? "font-bold text-danger" : "text-muted")}>{w.days} d</span>
                  </div>
                  {w.next && !held && w.holder === "Urban" && (
                    <div className="pl-[26px]"><NextStepButton label={w.next} onClick={() => moveNext(w)} /></div>
                  )}
                </article>
              );
            })}
            {g.rows.length === 0 && <span className="px-1 py-3 text-center text-small italic text-muted">Nothing assigned · has room</span>}
          </div>
        </section>
      ))}
    </div>
  );
}
