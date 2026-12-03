import type { ReactNode } from "react";
import { cx, DataStamp, MenuItem, Popover } from "@/ui";

// Small caps badge for tiles only some roles can see (D109).
export function RoleBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-[18px] flex-none items-center whitespace-nowrap rounded-flag bg-sunken px-1.5 text-[10px] font-bold tracking-normal text-slate">
      {children}
    </span>
  );
}

// The ⋯ menu on every tile.
function TileMenu({ onOpenList, onRemove }: { onOpenList?: () => void; onRemove?: () => void }) {
  return (
    <Popover
      align="right"
      trigger={(toggle) => (
        <button
          type="button"
          aria-label="Chart menu"
          onClick={toggle}
          className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-mist hover:text-ink"
        >
          ⋯
        </button>
      )}
    >
      {(close) => (
        <>
          {onOpenList && <MenuItem onClick={() => { close(); onOpenList(); }}>Open the list behind it</MenuItem>}
          <MenuItem onClick={close}>Download CSV</MenuItem>
          {onRemove && <MenuItem onClick={() => { close(); onRemove(); }}>Remove from dashboard</MenuItem>}
        </>
      )}
    </Popover>
  );
}

// Dashboard tile: 15/700 title saying what's counted, ⋯ menu, DataStamp footer (README §8, N43).
export function ChartTile({ title, sub, badge, stamp, onOpenList, onRemove, dashed, children }: {
  title: ReactNode;
  sub?: ReactNode;
  badge?: string;
  stamp: ReactNode;
  onOpenList?: () => void;
  onRemove?: () => void;
  dashed?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cx(
        "flex min-w-0 flex-col gap-[9px] rounded-card border bg-surface p-3.5",
        dashed ? "border-dashed border-line-strong" : "border-line",
      )}
    >
      <div className="flex items-center gap-2">
        <h3 className="m-0 min-w-0 text-section text-ink">{title}</h3>
        <span className="ml-auto flex flex-none items-center gap-1">
          {badge && <RoleBadge>{badge}</RoleBadge>}
          <TileMenu onOpenList={onOpenList} onRemove={onRemove} />
        </span>
      </div>
      {sub && <span className="-mt-1.5 text-small text-muted">{sub}</span>}
      {children}
      <div className="border-t border-line-row pt-[7px]">
        <DataStamp bordered={false}>{stamp}</DataStamp>
      </div>
    </section>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-label font-normal tracking-normal">
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-[5px]">
          <i className="h-[9px] w-[9px] rounded-[2px]" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}
