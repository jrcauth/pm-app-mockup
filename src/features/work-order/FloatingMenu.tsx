import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/ui";

// A Popover that renders in a portal with fixed position, so it is never clipped by a scrolling table card
// or the peek panel. Clicks inside it don't reach the row underneath. Candidate to fold into src/ui Popover.
export function FloatingMenu({ trigger, children, width = 240, align = "left" }: {
  trigger: (toggle: (e: MouseEvent) => void, open: boolean) => ReactNode;
  children: (close: () => void) => ReactNode;
  width?: number;
  align?: "left" | "right";
}) {
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; maxHeight: number } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setPos(null), []);

  const toggle = (e: MouseEvent) => {
    e.stopPropagation();
    if (pos) return close();
    const r = anchor.current!.getBoundingClientRect();
    const left = align === "right" ? Math.max(8, r.right - width) : Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const below = window.innerHeight - r.bottom - 12;
    if (below < 240 && r.top > below) setPos({ bottom: window.innerHeight - r.top + 4, left, maxHeight: r.top - 12 });
    else setPos({ top: r.bottom + 4, left, maxHeight: below });
  };

  useEffect(() => {
    if (!pos) return;
    const inside = (t: EventTarget | null) => !!t && (menu.current?.contains(t as Node) || anchor.current?.contains(t as Node));
    const down = (e: globalThis.MouseEvent) => { if (!inside(e.target)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const scroll = (e: Event) => { if (!menu.current?.contains(e.target as Node)) close(); };
    document.addEventListener("mousedown", down);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", down);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
    };
  }, [pos, close]);

  return (
    <span ref={anchor} className="inline-flex max-w-full" onDoubleClick={(e) => e.stopPropagation()}>
      {trigger(toggle, !!pos)}
      {pos &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width, maxHeight: pos.maxHeight }}
            className="fixed z-20 overflow-auto rounded-card border border-line bg-surface py-1 text-body shadow-popover"
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </span>
  );
}

/** Caps group label inside a menu. */
export function MenuGroup({ children }: { children: ReactNode }) {
  return <div className="label-caps px-3 pb-1 pt-2">{children}</div>;
}

export function MenuDivider() {
  return <div className="my-1 border-t border-line" />;
}

/** Menu row with an optional tick for the current choice. */
export function MenuOption({ children, onClick, checked, disabled, danger, right }: {
  children: ReactNode;
  onClick?: () => void;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  right?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "flex w-full items-center gap-2 px-3 py-1.5 text-left",
        disabled ? "cursor-default text-muted" : "hover:bg-mist",
        danger ? "text-danger" : !disabled && "text-ink",
      )}
    >
      <span className="w-3 flex-none text-small font-bold text-brand">{checked ? "✓" : ""}</span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {right && <span className="flex-none text-small text-muted">{right}</span>}
    </button>
  );
}
