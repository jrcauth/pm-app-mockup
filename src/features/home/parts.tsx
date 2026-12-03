// Small building blocks for the Home screens. Candidates to move into src/ui once other screens need them.
import type { ReactNode } from "react";
import { cx, holderTone, TimesheetPill, type Holder, type TimesheetState } from "@/ui";
import { TODAY_LABEL } from "./data";

/** Page body: 24px padding, 16px gaps, max 1280 wide. */
export function HomeBody({ children }: { children: ReactNode }) {
  return <div className="flex max-w-[1280px] flex-col gap-4 p-6">{children}</div>;
}

/** "Good morning, Maya" + date line. */
export function Greeting({ title, meta = TODAY_LABEL }: { title: ReactNode; meta?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h1 className="m-0 whitespace-nowrap text-page text-ink">{title}</h1>
      <span className="text-small text-muted">{meta}</span>
    </div>
  );
}

/** Card whose header sits above a divider and whose body is a list of rows. */
export function ListCard({ title, badge, aside, children }: { title: ReactNode; badge?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-card border border-line bg-surface">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <h2 className="m-0 text-section text-ink">{title}</h2>
        {badge !== undefined && (
          <span className="h-5 rounded-full bg-brand-tint px-2 text-small font-bold leading-5 text-brand">{badge}</span>
        )}
        {aside && <span className="ml-auto text-small text-muted">{aside}</span>}
      </header>
      <div>{children}</div>
    </section>
  );
}

/** One row in a ListCard. With onClick it is a link row (hover mist). */
export function ListRow({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <div
      role={onClick ? "link" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter") onClick(); } : undefined}
      className={cx(
        "border-b border-line-row px-4 last:rounded-b-card last:border-b-0",
        onClick && "cursor-pointer transition-colors hover:bg-mist",
        className ?? "flex items-center gap-2.5 py-[9px]",
      )}
    >
      {children}
    </div>
  );
}

/** Plain card: 1px border, no shadow, 14–16px padding. */
export function PlainCard({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("min-w-0 rounded-card border border-line bg-surface", className ?? "flex flex-col gap-2.5 px-4 py-3.5")}>{children}</section>;
}

/** Small holder-coloured chip ("Customer · 9 d"). Holder colours are only for holders. */
export function HolderChip({ holder, children }: { holder: Holder; children: ReactNode }) {
  const t = holderTone(holder);
  return (
    <span
      style={{ background: t.bg, color: t.fg }}
      className="inline-flex h-5 flex-none items-center whitespace-nowrap rounded-full px-2 text-[11px] font-semibold"
    >
      {children}
    </span>
  );
}

/** A figure that is read, not clicked (scorecard, billing). Clickable tiles use StatTile. */
export function FigureTile({ label, value, delta, deltaGood, def, big }: {
  label: string;
  value: ReactNode;
  delta?: string;
  deltaGood?: boolean;
  def?: string;
  big?: boolean;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1 rounded-card border border-line bg-surface", big ? "p-4" : "p-3.5")}>
      <span className="label-caps">{label}</span>
      <span className={cx("font-bold leading-[1.1] text-ink", big ? "text-[30px]" : "text-stat")}>{value}</span>
      {delta && <span className={cx("text-small font-semibold", deltaGood ? "text-brand" : "text-danger")}>{delta}</span>}
      {def && <span className="text-[11px] text-muted">{def}</span>}
    </div>
  );
}

/** Week pace in one line: label, WO/General bar, logged / available, state, action (PaceBar, inline variant). */
export function WeekPaceCard({ range, sub, logged, available, wo, general, state, action }: {
  range: string;
  sub: string;
  logged: number;
  available: number;
  wo: number;
  general: number;
  state: TimesheetState;
  action: ReactNode;
}) {
  const pct = (n: number) => `${Math.min(100, (n / available) * 100)}%`;
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-card border border-line bg-surface px-4 py-3.5">
      <div className="flex flex-col gap-0.5">
        <span className="label-caps">This week · {range}</span>
        <span className="text-small text-muted">{sub}</span>
      </div>
      <div className="flex h-2.5 min-w-[200px] flex-1 overflow-hidden rounded-full bg-sunken">
        <i style={{ width: pct(wo), background: "var(--chart-1)" }} />
        <i style={{ width: pct(general), background: "var(--chart-2)" }} />
      </div>
      <span className="font-bold text-ink">
        {logged} <span className="font-normal text-muted">/ {available} h</span>
      </span>
      <TimesheetPill state={state} />
      {action}
    </section>
  );
}

export const dueClass = (late: boolean) => (late ? "font-bold text-danger" : "");
