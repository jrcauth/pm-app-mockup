import { cx } from "./tone";

export type StageState = "done" | "current" | "upcoming" | "na";
export const STAGE_LABELS = ["Prelim", "Field", "Model", "Prelim res.", "Report"] as const;

function seg(state: StageState) {
  return {
    background: state === "done" ? "var(--usg-green)" : state === "current" ? "var(--usg-leaf)" : state === "upcoming" ? "var(--border)" : "transparent",
    border: state === "na" ? "1px dashed var(--border-strong)" : "none",
    outline: state === "current" ? "1.5px solid var(--usg-green)" : "none",
    outlineOffset: 1,
  };
}

// Five stages rolled up from status (Bible §09b). Compact in a table cell; labelled in the peek panel / WO page.
export function StageTrack({ stages, labelled }: { stages: StageState[]; labelled?: boolean }) {
  if (labelled) {
    return (
      <div className="grid grid-cols-5 gap-1">
        {stages.map((s, i) => (
          <div key={i} className="flex flex-col gap-1">
            <i className="h-1.5 rounded-[3px]" style={seg(s)} />
            <span className={cx("text-label font-normal tracking-normal", s === "na" ? "text-line-strong" : "text-muted")}>{STAGE_LABELS[i]}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <span className="flex gap-[3px]" title={stages.map((s, i) => `${STAGE_LABELS[i]}: ${s}`).join(" · ")}>
      {stages.map((s, i) => (
        <i key={i} className="h-1.5 w-[13px] rounded-[3px]" style={seg(s)} />
      ))}
    </span>
  );
}
