import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cx } from "./tone";

// Dialog: width 460 by default, padding 20, title names the WO, primary repeats the verb (Bible §14).
export function Dialog({ open, onClose, title, subtitle, width = 460, footer, children }: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  width?: number;
  footer?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div onClick={onClose} className="fixed inset-0 z-20 flex items-center justify-center bg-[color:var(--scrim)]">
      <div
        role="dialog"
        aria-modal
        onClick={(e) => e.stopPropagation()}
        style={{ width }}
        className="flex max-h-[86vh] max-w-[92vw] flex-col rounded-card bg-surface shadow-dialog"
      >
        <div className="flex flex-col gap-2 border-b border-line px-5 pb-3 pt-[18px]">
          <span className="text-[17px] font-bold text-ink">{title}</span>
          {subtitle}
        </div>
        <div className="flex flex-col gap-3.5 overflow-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// Peek panel: 420 px, right, white, left border (README §2).
export function PeekPanel({ children, onClose, header }: { children: ReactNode; onClose: () => void; header: ReactNode }) {
  return (
    <aside className="flex w-[var(--peek-w)] flex-none flex-col overflow-auto border-l border-line bg-surface">
      <div className="flex items-start gap-2 border-b border-line px-4 py-3.5">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">{header}</div>
        <button aria-label="Close" onClick={onClose} className="flex h-[26px] w-[26px] items-center justify-center rounded-full text-muted hover:bg-mist">
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>
      {children}
    </aside>
  );
}

export function PanelSection({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-col gap-2 border-b border-line px-4 py-3.5 last:border-b-0", className)}>
      {title && <span className="label-caps">{title}</span>}
      {children}
    </div>
  );
}

// Toast with Undo, 5 seconds, bottom-left (README §4). No confirmations for reversible actions.
interface ToastApi { show: (text: string, onUndo?: () => void) => void }
const ToastCtx = createContext<ToastApi>({ show: () => {} });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; onUndo?: () => void } | null>(null);
  const timer = useRef<number>();
  const show = useCallback((text: string, onUndo?: () => void) => {
    window.clearTimeout(timer.current);
    setToast({ text, onUndo });
    timer.current = window.setTimeout(() => setToast(null), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      {toast && (
        <div data-toast className="fixed bottom-5 left-5 z-30 flex items-center gap-3.5 rounded-card bg-ink px-3.5 py-2.5 text-white shadow-popover">
          <span>{toast.text}</span>
          {toast.onUndo && (
            <button
              onClick={() => { toast.onUndo?.(); setToast(null); }}
              className="font-bold text-signal"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

// Popover menu anchored under its trigger.
export function Popover({ trigger, children, align = "left" }: { trigger: (toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex">
      {trigger(() => setOpen((o) => !o))}
      {open && (
        <div className={cx("absolute top-full z-10 mt-1 min-w-[200px] rounded-card border border-line bg-surface py-1 shadow-popover", align === "right" ? "right-0" : "left-0")}>
          {children(() => setOpen(false))}
        </div>
      )}
    </span>
  );
}

export function MenuItem({ children, onClick, muted }: { children: ReactNode; onClick?: () => void; muted?: boolean }) {
  return (
    <button onClick={onClick} className={cx("flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-mist", muted ? "text-muted" : "text-ink")}>
      {children}
    </button>
  );
}
