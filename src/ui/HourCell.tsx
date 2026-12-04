import { useState } from "react";
import { cx } from "./tone";

export type HourCellState = "empty" | "filled" | "note" | "missing" | "sentback" | "approved" | "pto" | "holiday";

/** Round to 0.25 steps: "2.3" becomes 2.25 (Bible §12). */
export const toQuarter = (n: number) => Math.round(n * 4) / 4;
export const fmtHours = (n: number | "" | undefined) => (n === "" || n === undefined || n === 0 ? "" : String(n).replace(/^0\./, "."));

// 56 × 30 cell. Typing saves a draft on blur. Approved locks; PTO and holidays are labels (Bible §12).
export function HourCell({ value, state = value ? "filled" : "empty", onChange, readOnly, width = 56, label }: {
  value: number | "";
  state?: HourCellState;
  /** Text on a day off ("Vacation", "Sick" …); defaults to PTO / Hol. */
  label?: string;
  onChange?: (v: number | "") => void;
  readOnly?: boolean;
  width?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  if (state === "pto" || state === "holiday") {
    return (
      <span style={{ width }} className="inline-flex h-[30px] items-center justify-center rounded-input bg-sunken text-label font-semibold tracking-normal text-slate">
        {label ?? (state === "pto" ? "PTO" : "Hol")}
      </span>
    );
  }
  const locked = readOnly || state === "approved";
  const base = cx(
    "h-[30px] rounded-input px-2 text-right font-semibold text-ink",
    state === "sentback" ? "border-[1.5px] border-danger bg-danger-bg text-danger" : state === "approved" ? "border border-transparent bg-sunken" : "border border-line bg-surface",
    // A note: a small green corner, top right. A General entry still needing one: wheat with an amber corner.
    state === "note" && "bg-[linear-gradient(225deg,var(--usg-green)_7px,transparent_7px)]",
    state === "missing" && "!border-[color:var(--wheat-border)] bg-[linear-gradient(225deg,var(--holder-customer-dot)_7px,var(--wheat-bg)_7px)]",
  );
  if (locked) {
    return <span style={{ width }} className={cx(base, "inline-flex items-center justify-end")}>{fmtHours(value)}</span>;
  }
  return (
    <span className="relative inline-flex" title={hint || undefined}>
      <input
        inputMode="decimal"
        style={{ width }}
        className={cx(base, "focus:border-[1.5px] focus:border-brand focus:shadow-[0_0_0_3px_var(--success-bg)] focus:outline-none")}
        value={draft ?? fmtHours(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft === null) return;
          const n = parseFloat(draft);
          const v = draft.trim() === "" || isNaN(n) ? "" : toQuarter(n);
          setHint(v !== "" && v !== n ? `Rounded to ${v}` : "");
          setDraft(null);
          onChange?.(v);
        }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      />
      {hint && <span className="absolute -bottom-3.5 right-0 whitespace-nowrap text-[10px] text-muted">{hint}</span>}
    </span>
  );
}
