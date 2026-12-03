import type { ReactNode } from "react";
import { cx } from "@/ui";

export type PhoneView = "work" | "time" | "wo";

// A phone in the browser (D84): about 375 × 740, rounded, dark bezel, status bar on top.
export function PhoneFrame({ label, time, children }: { label: string; time: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <span className="font-semibold text-slate">{label}</span>
      <div className="relative flex h-[740px] w-[375px] flex-none flex-col overflow-hidden rounded-[44px] border-[10px] border-ink bg-canvas">
        <div className="flex h-10 flex-none items-center justify-between px-[22px] text-small font-semibold text-ink">
          <span>{time}</span>
          <span aria-hidden>●●● ▮</span>
        </div>
        {children}
      </div>
    </div>
  );
}

const ITEMS: { label: string; view?: PhoneView }[] = [
  { label: "Home", view: "work" },
  { label: "Schedule", view: "wo" },
  { label: "Log time", view: "time" },
  { label: "Search" },
];

// On a phone the menu becomes a 4-item bottom bar (README "App shell").
export function BottomBar({ active, onPick }: { active: PhoneView; onPick: (v: PhoneView | "search") => void }) {
  return (
    <nav className="grid h-16 flex-none grid-cols-4 border-t border-line bg-surface">
      {ITEMS.map((it) => (
        <button
          key={it.label}
          type="button"
          onClick={() => onPick(it.view ?? "search")}
          className={cx("text-label font-semibold tracking-normal", it.view === active ? "text-brand" : "text-slate")}
        >
          {it.label}
        </button>
      ))}
    </nav>
  );
}

// White header band under the status bar.
export function PhoneHeader({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("flex flex-none flex-col gap-2.5 border-b border-line bg-surface px-4 pb-3 pt-1", className)}>{children}</div>;
}

export function PhoneCard({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx("flex flex-col rounded-card border border-line bg-surface p-3", onClick && "cursor-pointer", className)}>
      {children}
    </div>
  );
}

/** 44 px phone hit target for the next status (README density: phone ≥ 44 px). */
export function PhoneNextStep({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-11 items-center justify-center rounded-full border-[1.5px] border-brand bg-surface font-semibold text-brand hover:bg-brand-tint"
    >
      {label} →
    </button>
  );
}
