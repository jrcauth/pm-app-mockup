import type { ReactNode } from "react";
import { cx } from "./tone";

export interface TabItem<K extends string = string> {
  key: K;
  label: ReactNode;
  /** Count or short tag shown after the label in muted text. */
  count?: ReactNode;
  /** Small muted tag (e.g. "shared", "personal"). */
  tag?: string;
}

// Underline tabs: the menu, saved views, dashboards, admin (Bible §05, §10).
export function Tabs<K extends string>({ items, active, onChange, className }: {
  items: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={cx("no-scrollbar flex gap-0.5 overflow-x-auto border-b border-line", className)}>
      {items.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={cx(
              "-mb-px flex-none whitespace-nowrap border-b-2 px-3 py-2 text-body transition-colors",
              on ? "border-brand font-bold text-brand" : "border-transparent font-medium text-slate hover:text-brand",
            )}
          >
            {t.label}
            {t.count !== undefined && t.count !== "" && <span className="ml-1 font-semibold text-muted">{t.count}</span>}
            {t.tag && <span className="ml-1.5 text-label font-semibold normal-case tracking-normal text-muted">{t.tag}</span>}
          </button>
        );
      })}
    </div>
  );
}

// Vertical tabs down the left of the work order page (Bible §11).
export function SideTabs<K extends string>({ items, active, onChange }: {
  items: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
}) {
  return (
    <nav className="sticky top-0 flex w-[170px] flex-none flex-col gap-0.5 self-start">
      {items.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cx(
              "flex items-center justify-between rounded-input px-3 py-2 text-left text-body transition-colors",
              on ? "bg-brand-tint font-bold text-brand" : "font-medium text-slate hover:bg-mist",
            )}
          >
            <span>{t.label}</span>
            {t.count !== undefined && t.count !== "" && <span className="text-small font-semibold text-muted">{t.count}</span>}
          </button>
        );
      })}
    </nav>
  );
}
