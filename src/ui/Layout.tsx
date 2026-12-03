import type { ReactNode } from "react";
import { cx } from "./tone";

// One PageHeader per page: title, meta, actions right (Bible §05).
export function PageHeader({ title, meta, actions, children }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-6 pt-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-page text-ink">{title}</h1>
        {meta && <span className="text-small text-muted">{meta}</span>}
        <div className="flex-1" />
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

// Cards: 1px border, no shadow (Bible §04).
export function Card({ title, action, children, className, pad = true, dashed }: {
  title?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  pad?: boolean;
  dashed?: boolean;
}) {
  return (
    <section className={cx("flex min-w-0 flex-col rounded-card border bg-surface", dashed ? "border-dashed border-line-strong" : "border-line", className)}>
      {(title || action) && (
        <header className="flex items-center gap-2 px-4 pb-2 pt-3.5">
          <h2 className="m-0 text-section text-ink">{title}</h2>
          <div className="flex-1" />
          {action}
        </header>
      )}
      <div className={cx(pad && "px-4 pb-4", !title && !action && pad && "pt-4")}>{children}</div>
    </section>
  );
}

// Label over value pairs: WO header meta, peek panel meta.
export function MetaPair({ k, v, tone }: { k: string; v: ReactNode; tone?: "danger" }) {
  return (
    <div className="flex flex-col gap-px">
      <span className="text-[10px] font-bold uppercase tracking-[.08em] text-muted">{k}</span>
      <span className={cx("font-semibold", tone === "danger" ? "text-danger" : "text-ink")}>{v}</span>
    </div>
  );
}

// Wheat prompt card: "Check before approving", "Sent back", "Possible duplicates". Prompts, never blocks.
export function WheatCard({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-card border border-wheat-line bg-wheat px-3.5 py-3 text-ink">
      {title && <b>{title}</b>}
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-card border border-dashed border-line-strong px-6 py-10 text-center">
      <b className="text-ink">{title}</b>
      {children && <span className="text-small text-muted">{children}</span>}
    </div>
  );
}
