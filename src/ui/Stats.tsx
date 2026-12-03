import type { ReactNode } from "react";
import { cx } from "./tone";

// A tile is never a dead number: it always opens the list behind it (Bible §13, README Home).
export function StatTile({ label, value, valueColor, cta = "View list →", onClick, delta, deltaColor, definition }: {
  label: string;
  value: ReactNode;
  valueColor?: string;
  cta?: string;
  onClick?: () => void;
  delta?: string;
  deltaColor?: string;
  definition?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-col gap-1 rounded-card border border-line bg-surface px-4 py-3.5 text-left transition-colors hover:border-line-strong"
    >
      <span className="label-caps">{label}</span>
      <span className="text-stat text-ink" style={valueColor ? { color: valueColor } : undefined}>{value}</span>
      {delta && <span className="text-small font-semibold" style={{ color: deltaColor }}>{delta}</span>}
      {definition && <span className="text-small text-muted">{definition}</span>}
      {onClick && <span className="text-small font-semibold text-brand">{cta}</span>}
    </button>
  );
}

// Every dashboard number says what it counts and when it was calculated (N43).
export function DataStamp({ children = "Approved hours only · calculated 8:02 am", bordered = true }: { children?: ReactNode; bordered?: boolean }) {
  return (
    <div className={cx("text-label font-normal tracking-normal text-muted", bordered && "mt-3 border-t border-line pt-2")}>
      {children} · <span className="italic">sample data</span>
    </div>
  );
}

// Week pace: available hours after time off (N21), split WO / General.
export function PaceBar({ logged, available, wo, general, compact }: { logged: number; available: number; wo: number; general: number; compact?: boolean }) {
  const pct = (n: number) => `${Math.min(100, (n / available) * 100)}%`;
  return (
    <div className={cx("flex flex-col gap-1.5", compact ? "min-w-[180px]" : "")}>
      <div className="flex items-baseline gap-1">
        <span className={cx("font-bold text-ink", compact ? "text-section" : "text-stat")}>{logged}</span>
        <span className="text-small text-muted">/ {available} h</span>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-sunken">
        <i style={{ width: pct(wo), background: "var(--chart-1)" }} />
        <i style={{ width: pct(general), background: "var(--chart-5)" }} />
      </div>
      {!compact && (
        <div className="flex flex-wrap gap-x-3 text-small text-muted">
          <span>Work orders {wo}</span>
          <span>General {general}</span>
          <span>to log {Math.max(0, available - logged)}</span>
        </div>
      )}
    </div>
  );
}

// Horizontal bar with value on the bar end (dashboard tiles).
export function BarRow({ label, sub, value, pct, color = "var(--chart-1)", labelWidth = 120 }: {
  label: ReactNode;
  sub?: ReactNode;
  value: ReactNode;
  pct: number;
  color?: string;
  labelWidth?: number;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex flex-none flex-col" style={{ width: labelWidth }}>
        <span className="ellipsis text-ink">{label}</span>
        {sub && <span className="ellipsis text-label font-normal tracking-normal text-muted">{sub}</span>}
      </div>
      <div className="h-3.5 flex-1 rounded-[3px] bg-sunken">
        <i className="block h-full rounded-[3px]" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
      </div>
      <span className="num w-10 flex-none font-semibold text-ink">{value}</span>
    </div>
  );
}
