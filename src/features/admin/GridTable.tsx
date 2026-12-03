import type { ReactNode } from "react";
import { cx } from "@/ui";

// Plain grid table used across Admin: sunken caps header, 34 px rows, row dividers.
// Wide tables scroll inside their card, never the page (README "Responsive").
export function GridTable({ cols, head, children, minWidth, className }: {
  cols: string;
  head: ReactNode[];
  children: ReactNode;
  minWidth?: number;
  className?: string;
}) {
  return (
    <div className={cx("overflow-x-auto rounded-card border border-line bg-surface", className)}>
      <div style={{ minWidth }}>
        <div className="label-caps grid h-8 items-center gap-2.5 border-b border-line bg-sunken px-4 tracking-[.06em]" style={{ gridTemplateColumns: cols }}>
          {head.map((h, i) => (
            <span key={i}>{h}</span>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}

export function GridRow({ cols, children, className, minHeight = 34 }: { cols: string; children: ReactNode; className?: string; minHeight?: number }) {
  return (
    <div className={cx("grid items-center gap-2.5 border-b border-line-row px-4 last:border-b-0", className)} style={{ gridTemplateColumns: cols, minHeight }}>
      {children}
    </div>
  );
}

// Card with a 15/700 title bar and a divider, for list cards (Admin → Data health, Holidays).
export function ListCard({ title, action, children, className }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx("overflow-hidden rounded-card border border-line bg-surface", className)}>
      <div className="flex items-center gap-2 border-b border-line px-3.5 py-3">
        <b className="text-section text-ink">{title}</b>
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {children}
    </div>
  );
}
