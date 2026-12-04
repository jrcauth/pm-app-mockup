import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cx } from "./tone";

// Labels sit above the field in caps label style; required fields get a dark * (Bible §08).
export function Field({ label, required, asked, error, hint, children, className }: {
  label: string;
  required?: boolean;
  /** "asked, can skip" fields */
  asked?: boolean;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("flex flex-col gap-1.5", className)}>
      <span className="label-caps">
        {label}
        {required && <span className="text-ink"> *</span>}
        {asked && <span className="font-normal normal-case tracking-normal"> · asked, can skip</span>}
      </span>
      {children}
      {error && <span className="text-small text-danger">{error}</span>}
      {hint && !error && <span className="text-small text-muted">{hint}</span>}
    </label>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function TextInput({ className, invalid, ...rest }, ref) {
  return (
    <input
      ref={ref}
      className={cx(
        "h-control w-full rounded-input border bg-surface px-2.5 text-body text-ink placeholder:text-muted",
        "focus:border-[1.5px] focus:border-brand focus:shadow-[0_0_0_3px_var(--success-bg)] focus:outline-none",
        invalid ? "border-danger" : "border-line-strong",
        className,
      )}
      {...rest}
    />
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cx(
        "min-h-16 w-full rounded-input border border-line-strong bg-surface px-2.5 py-2 text-body text-ink placeholder:text-muted",
        "focus:border-[1.5px] focus:border-brand focus:shadow-[0_0_0_3px_var(--success-bg)] focus:outline-none",
        className,
      )}
      {...rest}
    />
  );
});

// 2–7 fixed options (Bible §08).
export function Segmented<K extends string>({ options, value, onChange, size = "md" }: {
  options: readonly K[] | { key: K; label: ReactNode }[];
  value: K;
  onChange: (v: K) => void;
  size?: "md" | "sm";
}) {
  const items = (options as readonly (K | { key: K; label: ReactNode })[]).map((o) => (typeof o === "string" ? { key: o, label: o } : o));
  return (
    <div className="inline-flex flex-wrap self-start overflow-hidden rounded-full border border-line-strong">
      {items.map((o, i) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          className={cx(
            size === "md" ? "px-[11px] py-[5px] text-body" : "px-2.5 py-[3px] text-small",
            i > 0 && "border-l border-line-strong",
            o.key === value ? "bg-brand font-semibold text-white" : "bg-surface text-body hover:bg-mist",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Quick-pick hours in 0.25 steps (Bible §08).
export function QuickHours({ value, onChange, options = [0.25, 0.5, 1, 2, 4, 8] }: { value?: number; onChange: (h: number) => void; options?: number[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((h) => (
        <button
          key={h}
          type="button"
          onClick={() => onChange(h)}
          className={cx(
            "h-11 min-w-11 rounded-full border px-3 font-semibold",
            value === h ? "border-brand bg-brand text-white" : "border-line-strong bg-surface text-ink hover:bg-mist",
          )}
        >
          {String(h).replace(/^0\./, ".")}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2">
      <span
        onClick={() => onChange(!checked)}
        className={cx(
          "inline-flex h-4 w-4 items-center justify-center rounded-[4px] border text-[11px] font-bold text-white",
          checked ? "border-brand bg-brand" : "border-line-strong bg-surface",
        )}
      >
        {checked && "✓"}
      </span>
      {label}
    </label>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2">
      <span onClick={() => onChange(!on)} className={cx("relative h-[18px] w-8 rounded-full transition-colors", on ? "bg-brand" : "bg-line-strong")}>
        <i className={cx("absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-all", on ? "left-4" : "left-[2px]")} />
      </span>
      {label}
    </label>
  );
}
