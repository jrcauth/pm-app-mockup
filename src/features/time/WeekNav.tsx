import { cx } from "@/ui";

// ‹ week › stepper: round 28 px arrows (26 in the Approvals list), label bold ink.
export function WeekNav({ label, onPrev, onNext, size = 28, labelClass }: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  size?: number;
  labelClass?: string;
}) {
  const arrow = (dir: "prev" | "next") => (
    <button
      type="button"
      aria-label={dir === "prev" ? "Previous week" : "Next week"}
      onClick={dir === "prev" ? onPrev : onNext}
      style={{ width: size, height: size }}
      className="flex flex-none items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:bg-mist"
    >
      {dir === "prev" ? "‹" : "›"}
    </button>
  );
  return (
    <span className="inline-flex items-center gap-0.5">
      {arrow("prev")}
      <b className={cx("whitespace-nowrap px-2 text-ink", labelClass)}>{label}</b>
      {arrow("next")}
    </span>
  );
}
