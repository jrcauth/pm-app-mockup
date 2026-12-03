import { Fragment, useState } from "react";
import { PICK_LISTS, SETUP_TYPES } from "@/mock/data";
import { TypeTag } from "@/ui";
import { GridRow, GridTable } from "./GridTable";

const COLS = "70px minmax(0,1fr) 80px 80px 100px 90px";
const right = (s: string) => <span className="block text-right">{s}</span>;

// Setup is locked in v1 and changes only through a release (D127). Shown read-only.
export function SetupTab() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <div className="max-w-[900px] rounded-card bg-mist px-4 py-3 text-slate">
        Read-only. Setup is data, not code. Changes ship in a release approved by the app owner. Items are retired, never deleted.{" "}
        <b>Current release: 1.0 · Dec 2026</b>
      </div>
      <GridTable cols={COLS} className="max-w-[900px]" head={["Type", "Stages used", right("Statuses"), right("Tasks"), right("Needed-by rules"), ""]}>
        {SETUP_TYPES.map((t) => (
          <Fragment key={t.code}>
            <GridRow cols={COLS} className="text-ink">
              <TypeTag type={t.code} />
              <span className="text-small">{t.stages}</span>
              <span className="num">{t.statuses}</span>
              <span className="num">{t.tasks}</span>
              <span className="num">{t.rules}</span>
              <button
                type="button"
                onClick={() => setOpen(open === t.code ? null : t.code)}
                className="text-right text-small font-semibold text-brand hover:text-brand-dark"
              >
                {open === t.code ? "Hide list" : "View list"}
              </button>
            </GridRow>
            {open === t.code && (
              <div className="border-b border-line-row bg-canvas px-4 py-2.5 text-small text-muted">
                {t.statuses} statuses across {t.stages.split(" · ").length} stage{t.stages.includes("·") ? "s" : ""}. The full list comes from the Status Map in the release notes.
              </div>
            )}
          </Fragment>
        ))}
      </GridTable>
      <div className="flex flex-wrap gap-2.5">
        {PICK_LISTS.map(([n, c]) => (
          <span key={n} className="inline-flex h-[30px] items-center gap-2 rounded-input border border-line bg-surface px-3 text-ink">
            {n}
            <b className="text-small text-muted">{c}</b>
          </span>
        ))}
      </div>
    </>
  );
}
