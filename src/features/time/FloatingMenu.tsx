import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Same API as the shared Popover, but the menu is portalled with fixed position, so it is not clipped by a
// card that scrolls sideways (the week grid). Closes on outside click, Escape, scroll and resize.
export function FloatingMenu({ trigger, children, align = "left" }: {
  trigger: (toggle: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number }>({ top: 0 });
  const anchor = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const r = anchor.current.getBoundingClientRect();
    setPos(align === "right" ? { top: r.bottom + 4, right: window.innerWidth - r.right } : { top: r.bottom + 4, left: r.left });
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!anchor.current?.contains(t) && !menu.current?.contains(t)) close();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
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
  }, [open]);

  return (
    <span ref={anchor} className="relative inline-flex">
      {trigger(() => setOpen((o) => !o))}
      {open && createPortal(
        <div
          ref={menu}
          style={{ position: "fixed", top: pos.top, left: pos.left, right: pos.right }}
          className="z-30 max-h-[320px] min-w-[200px] overflow-auto rounded-card border border-line bg-surface py-1 shadow-popover"
        >
          {children(close)}
        </div>,
        document.body,
      )}
    </span>
  );
}
