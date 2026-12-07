import type { MouseEvent, ReactNode } from "react";
import { cx, holderTone, timesheetTone, type Holder, type TimesheetState } from "./tone";

// WO type: neutral, fixed width, never coloured (Bible §09a).
export function TypeTag({ type }: { type: string }) {
  return (
    <span className="inline-flex w-[38px] flex-none justify-center rounded-flag bg-sunken text-label font-bold leading-5 tracking-normal text-ink">
      {type}
    </span>
  );
}

// Initials avatar; unassigned shows a dashed "+" (click to assign).
export function Avatar({ initials, size = 24, title, muted }: { initials?: string; size?: number; title?: string; muted?: boolean }) {
  const style = { width: size, height: size, fontSize: size <= 24 ? 10 : 11, lineHeight: `${size}px` };
  if (!initials) {
    return (
      <span
        title={title ?? "Unassigned · click to assign"}
        style={{ ...style, lineHeight: `${size - 3}px`, fontSize: 13 }}
        className="inline-block flex-none cursor-pointer rounded-full border-[1.5px] border-dashed border-line-strong text-center font-bold text-muted"
      >
        +
      </span>
    );
  }
  return (
    <span
      title={title}
      style={style}
      className={cx("inline-block flex-none rounded-full text-center font-bold text-white", muted ? "bg-line-strong" : "bg-slate")}
    >
      {initials}
    </span>
  );
}

export type FlagKind = "overdue" | "stuck" | "missing" | "hold" | "rev" | "oos" | "linked";

const FLAG: Record<FlagKind, string> = {
  overdue: "bg-danger-bg text-danger",
  stuck: "bg-danger-bg text-danger",
  // Plain grey tags: yellow means the customer has the job and nothing else (D192).
  missing: "border border-dashed border-line-strong bg-surface text-slate",
  hold: "bg-slate text-white",
  rev: "border border-slate text-slate",
  oos: "bg-sunken text-slate",
  linked: "bg-[color:var(--holder-field-bg)] text-[color:var(--holder-field-fg)]",
};

// Flags prompt; they never block. Max two per row, then "+n" (Bible §09a).
export function Flag({ kind, children, title }: { kind: FlagKind; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex h-5 flex-none items-center whitespace-nowrap rounded-flag px-1.5 text-label font-bold tracking-normal", FLAG[kind])}>
      {children}
    </span>
  );
}

// Status pill: holder colour, status name always printed (Bible §09b). With onClick it opens the status picker.
export function StatusPill({ status, holder, size = "sm", picker, onClick }: {
  status: string;
  holder: Holder;
  size?: "sm" | "md";
  picker?: boolean;
  onClick?: (e: MouseEvent) => void;
}) {
  const t = holderTone(holder);
  return (
    <span
      onClick={onClick}
      style={{ background: t.bg, color: t.fg }}
      className={cx(
        "inline-flex max-w-full items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-2.5 font-semibold",
        size === "sm" ? "h-[22px] text-small" : "h-[26px] text-small",
        (picker || onClick) && "cursor-pointer",
      )}
    >
      <i className="h-[7px] w-[7px] flex-none rounded-full" style={{ background: t.dot ?? t.fg }} />
      <span className="ellipsis">{status}</span>
      {picker && <span aria-hidden>▾</span>}
    </span>
  );
}

export function TimesheetPill({ state }: { state: TimesheetState }) {
  const t = timesheetTone(state);
  return (
    <span
      style={{ background: t.bg, color: t.fg, border: t.border }}
      className="inline-flex h-[22px] flex-none items-center whitespace-nowrap rounded-full px-2.5 text-small font-semibold"
    >
      {state}
    </span>
  );
}

// The only button inside a table row (Bible §07, §09b). Primary variant is used in the peek panel and WO header.
// A way back (a QC return, customer comments) is marked ↩ and drawn plain, so the forward step stays the obvious one (N82).
export function NextStepButton({ label, onClick, primary, back, title }: { label: string; onClick?: (e: MouseEvent) => void; primary?: boolean; back?: boolean; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      onClick={(e) => { e.stopPropagation(); onClick?.(e); }}
      className={cx(
        "inline-flex flex-none items-center overflow-hidden whitespace-nowrap rounded-full font-semibold transition-colors",
        primary ? "max-w-[200px]" : "max-w-[148px]",
        back
          ? cx("border border-line-strong bg-surface text-small text-slate hover:border-ink hover:text-ink", primary ? "h-7 px-3.5" : "h-6 px-2.5")
          : primary
            ? "h-7 bg-brand px-3.5 text-small text-white hover:bg-brand-dark"
            : "h-6 border border-brand bg-surface px-2.5 text-small text-brand hover:bg-brand-tint",
      )}
    >
      <span className="ellipsis">{back ? `↩ ${label}` : `${label} →`}</span>
    </button>
  );
}

// Filter chip in a filter row; active chips use the Urban tint.
export function FilterChip({ children, active, dashed, onClick }: { children: ReactNode; active?: boolean; dashed?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex h-[26px] flex-none items-center whitespace-nowrap rounded-full px-2.5 text-small font-semibold",
        active ? "border border-brand bg-brand-tint text-brand" : dashed ? "border border-dashed border-line-strong text-muted" : "border border-line-strong bg-surface text-slate hover:bg-mist",
      )}
    >
      {children}
    </button>
  );
}
