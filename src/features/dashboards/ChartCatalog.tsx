import { useState } from "react";
import { Button, cx, Dialog, TextInput } from "@/ui";
import { DASH } from "@/mock/data";

export type CatalogItem = { name: string; desc: string; tag: string; category: string };

const CATEGORY: Record<string, string> = {
  "Human Time per work order": "Human Time",
  "Avg cycle time by WO type": "Cycle Time",
  "Jobs in each status": "Flow",
  "QC round-trips by reviewer": "QC",
  "Delivered → invoiced": "Flow",
  "Weeks of backlog": "Flow",
};
const CATEGORIES = ["All", "Human Time", "Cycle Time", "Flow", "Training", "QC"];

export const CATALOG: CatalogItem[] = DASH.catalog.map(([name, desc, tag]) => ({ name, desc, tag, category: CATEGORY[name] ?? "Flow" }));

// Chart catalog (README §8): 620 px, search, category chips, rows with role tag and + Add / Added.
export function ChartCatalog({ open, onClose, isAdded, onToggle, onDashboard }: {
  open: boolean;
  onClose: () => void;
  isAdded: (name: string) => boolean;
  onToggle: (item: CatalogItem) => void;
  /** Name of the item already on this dashboard by default, if any. */
  onDashboard?: string;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const rows = CATALOG.filter(
    (c) => (cat === "All" || c.category === cat) && (q === "" || `${c.name} ${c.desc}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={620}
      title="Add a chart"
      subtitle={
        <div className="flex flex-col gap-2.5">
          <TextInput placeholder="Search the catalog…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={cx(
                  "h-6 rounded-full px-2.5 text-small",
                  c === cat ? "bg-brand font-semibold text-white" : "border border-line-strong bg-surface text-body hover:bg-mist",
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      }
      footer={<Button variant="primary" onClick={onClose}>Done</Button>}
    >
      <div className="-mx-5 -my-4 py-1.5">
        {rows.length === 0 && <div className="px-5 py-6 text-center text-muted">No charts match.</div>}
        {rows.map((c) => {
          const added = isAdded(c.name);
          const tag = c.name === onDashboard && added ? "ON THIS DASHBOARD" : c.tag === "ON THIS DASHBOARD" ? "" : c.tag;
          return (
            <div key={c.name} className="flex items-center gap-3 border-b border-line-row px-5 py-2.5 last:border-b-0">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="text-ink">{c.name}</b>
                <span className="text-small text-muted">{c.desc}</span>
              </div>
              {tag && <span className="text-label tracking-normal text-muted">{tag}</span>}
              <button
                type="button"
                onClick={() => onToggle(c)}
                className={cx(
                  "inline-flex h-[26px] flex-none items-center whitespace-nowrap rounded-full border px-3 text-small font-semibold",
                  added ? "border-line text-muted hover:bg-mist" : "border-brand text-brand hover:bg-brand-tint",
                )}
              >
                {added ? "Added" : "+ Add"}
              </button>
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}
