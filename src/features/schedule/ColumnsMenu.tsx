// Columns ▾: every WO field can be a column, and the shown ones can be put in any order (N56, N75).
// Drag a row (or use ↑ ↓) to reorder; ✕ hides it; the groups below add one. # and WO always stay first.
import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Lock, X } from "lucide-react";
import { Button, Popover, cx } from "@/ui";
import { MenuDivider, MenuGroup } from "@/features/work-order/FloatingMenu";
import { ALL_COLS, type ColKey } from "./model";

const GROUPS = ["Job", "People and dates", "Progress", "Field work", "Billing"] as const;

export function ColumnsMenu({ cols, onChange }: { cols: ColKey[]; onChange: (cols: ColKey[]) => void }) {
  const [drag, setDrag] = useState<ColKey | null>(null);
  const [over, setOver] = useState<ColKey | null>(null);
  const label = (k: ColKey) => ALL_COLS.find((c) => c.key === k)!.label;
  const locked = (k: ColKey) => !!ALL_COLS.find((c) => c.key === k)?.locked;
  const move = (k: ColKey, to: number) => {
    const out = cols.filter((c) => c !== k);
    out.splice(Math.max(0, Math.min(to, out.length)), 0, k);
    onChange(out);
  };
  const iconBtn = "rounded-[4px] p-0.5 text-muted hover:bg-surface hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <Popover align="right" trigger={(t) => <Button size="sm" onClick={t}>Columns ▾</Button>}>
      {() => (
        <div className="w-[300px]">
          <MenuGroup>Shown, left to right</MenuGroup>
          <p className="m-0 px-3 pb-1.5 text-small text-muted"># and WO are always first. Drag to reorder.</p>
          <div className="max-h-[300px] overflow-auto">
            {cols.map((k, i) => (
              <div
                key={k}
                draggable
                onDragStart={(e) => { setDrag(k); e.dataTransfer.effectAllowed = "move"; }}
                onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(k); } }}
                onDragLeave={() => setOver((o) => (o === k ? null : o))}
                onDrop={(e) => { e.preventDefault(); if (drag && drag !== k) move(drag, cols.indexOf(k)); setDrag(null); setOver(null); }}
                onDragEnd={() => { setDrag(null); setOver(null); }}
                className={cx(
                  "group flex h-[30px] cursor-grab items-center gap-1.5 px-2 hover:bg-mist",
                  drag === k && "opacity-40",
                  over === k && drag !== k && "shadow-[inset_0_2px_0_var(--usg-green)]",
                )}
              >
                <GripVertical size={14} className="flex-none text-line-strong" />
                <span className="flex-1 truncate text-body text-ink">{label(k)}</span>
                <button aria-label={`Move ${label(k)} left`} disabled={i === 0} onClick={() => move(k, i - 1)} className={iconBtn}><ArrowUp size={13} /></button>
                <button aria-label={`Move ${label(k)} right`} disabled={i === cols.length - 1} onClick={() => move(k, i + 1)} className={iconBtn}><ArrowDown size={13} /></button>
                {locked(k) ? (
                  <span title="Always shown; it can move" className="p-0.5 text-muted"><Lock size={12} /></span>
                ) : (
                  <button aria-label={`Hide ${label(k)}`} onClick={() => onChange(cols.filter((c) => c !== k))} className={iconBtn}><X size={13} /></button>
                )}
              </div>
            ))}
          </div>
          <MenuDivider />
          <div className="max-h-[260px] overflow-auto pb-1">
            {GROUPS.map((g) => {
              const hidden = ALL_COLS.filter((c) => c.group === g && !cols.includes(c.key));
              if (!hidden.length) return null;
              return (
                <div key={g}>
                  <MenuGroup>Add · {g}</MenuGroup>
                  {hidden.map((c) => (
                    <button key={c.key} onClick={() => onChange([...cols, c.key])} className="flex w-full items-center gap-2 px-3 py-1 text-left text-body text-ink hover:bg-mist">
                      <span className="text-brand">+</span> {c.label}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Popover>
  );
}
