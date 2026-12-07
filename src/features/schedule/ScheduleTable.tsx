import { isDone } from "@/mock/data";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { WorkOrder } from "@/mock/data";
import { Avatar, Checkbox, TypeTag, cx, holderTone, useToast } from "@/ui";
import { ENGINEERS, STARTED_STATUS, nextAfterStart } from "@/features/work-order/data";
import { FloatingMenu, MenuDivider, MenuGroup, MenuOption } from "@/features/work-order/FloatingMenu";
import { patchWO, useWorkOrders, type RankedWO } from "@/features/work-order/store";
import { DueMenu, HoldMenu, PersonCell, useCan } from "@/features/work-order/Editors";
import { fieldValue, useFieldEdits, type FieldKey } from "@/features/work-order/fields";
import { StatusPicker } from "@/features/work-order/StatusPicker";
import { NextSteps } from "@/features/work-order/NextSteps";
import { BUCKETS, WEEK_HOURS, parseSort, type ColKey, type Group, type SortKey } from "./model";
import { nextSort } from "./sorting";
import { BillingCommentCell, BillingRowActions, invoicesOf, useBilling } from "@/features/work-order/billing";
import { ArrowDown, ArrowUp, ChevronDown as Caret, Filter } from "lucide-react";

export type Look = "clean" | "grid";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

// Column widths. "grid" is the spreadsheet look: wider cells because each has its own padding and border.
const W: Record<Look, Record<string, string>> = {
  clean: { handle: "16px", pr: "24px", wo: "92px", type: "44px", cs: "minmax(0,1.7fr)", eng: "28px", qc: "28px", stage: "86px", status: "minmax(0,1.4fr)", days: "40px", due: "58px", next: "150px", hours: "48px", note: "minmax(0,1.2fr)" },
  grid: { handle: "22px", pr: "34px", wo: "100px", type: "60px", cs: "minmax(0,1.7fr)", eng: "52px", qc: "50px", stage: "98px", status: "minmax(0,1.4fr)", days: "62px", due: "78px", next: "164px", hours: "60px", note: "minmax(0,1.2fr)" },
};

const HEAD: Record<string, string> = {
  handle: "", pr: "#", wo: "WO", type: "Type", cs: "Customer — site", eng: "Eng", qc: "QC", stage: "Stage", status: "Status", days: "Days", due: "Due", next: "Next step", hours: "Hours", note: "Latest note", menu: "",
  billing: "", customer: "Customer", site: "Site", delivered: "Report", invoice: "Invoice #", invoiceDate: "Inv. sent", billingComment: "Billing comment", industry: "Industry", phase: "Phase", contact: "Contact", scope: "Scope", created: "Created", monitors: "Mon.", plannedDeploy: "Plan deploy", studyLength: "Study", actualDeploy: "Deployed", actualPickup: "Picked up", daysDeployed: "Days out",
};
const RIGHT = new Set(["days", "due", "hours", "delivered", "invoiceDate", "monitors", "daysDeployed", "created", "plannedDeploy", "actualDeploy", "actualPickup"]);
/** Widths of the extra field columns (read-only in the list). */
const FIELD_W: Record<string, string> = {
  menu: "30px", billing: "132px", customer: "minmax(0,1.1fr)", site: "minmax(0,1fr)", delivered: "88px", invoice: "92px", invoiceDate: "92px", billingComment: "minmax(0,1.3fr)", industry: "100px", phase: "120px", contact: "minmax(0,1fr)", scope: "minmax(0,1.4fr)", created: "72px", monitors: "52px",
  plannedDeploy: "84px", studyLength: "72px", actualDeploy: "78px", actualPickup: "78px", daysDeployed: "64px",
};
const FIELD_KEYS = new Set<string>(["customer", "site", "industry", "phase", "contact", "scope", "created", "monitors", "plannedDeploy", "studyLength", "actualDeploy", "actualPickup", "daysDeployed"]);
/** Interactive cells: a click there edits, it does not select the row. */
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

/** A heading's filter: the options to tick, and whether any is on. Built by the list from the view's filters. */
export interface HeadFilter {
  sections: { title?: string; options: { key: string; label: string; checked: boolean; toggle: () => void }[] }[];
  active: boolean;
  clear: () => void;
}

export function ScheduleTable({ groups, look, cols, peekOpen, sel, onSelect, onOpen, canDrag, onReorder, collapsed, onToggle, groupMeta, sort, onSort, filterFor, register }: {
  /** The WO Log: no priority number or drag handle, rows coloured by billing state, billing actions at the end (D202). */
  register?: boolean;
  groups: Group[];
  look: Look;
  cols: ColKey[];
  peekOpen: boolean;
  sel: string | null;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
  canDrag: boolean;
  onReorder: (id: string, target: string) => void;
  collapsed: Set<string>;
  onToggle: (key: string) => void;
  groupMeta?: (g: Group) => ReactNode;
  sort: SortKey;
  onSort: (s: SortKey) => void;
  filterFor: (col: string) => HeadFilter | undefined;
}) {
  const can = useCan();
  const edits = useFieldEdits();
  const billing = useBilling();
  const [dragOver, setDragOver] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);
  const grid = look === "grid";
  // Columns in the order the view keeps them (N75); # and WO always first, the row menu last.
  const keys: string[] = register
    ? ["wo", ...cols.filter((c) => !(c === "billingComment" && peekOpen)), "billing"]
    : ["handle", "pr", "wo", ...cols.filter((c) => !(c === "note" && peekOpen)), "menu"];
  const template = keys.map((k) => W[look][k] ?? FIELD_W[k] ?? "90px").join(" ");
  const rowH = grid ? 28 : 34; // compact only (Jack, 2026-12-04)
  const av = grid ? 20 : 24;
  const grouped = groups.length > 1 || groups[0]?.kind !== "none";
  const minWidth = keys.length * (grid ? 70 : 62) + 300;

  const cellCls = (k: string) =>
    cx("flex min-w-0 items-center", RIGHT.has(k) && "justify-end text-right", grid && "h-full border-r border-line-row px-2 last:border-r-0", grid && k === "handle" && "justify-center px-0");

  const cells = (w: RankedWO, i: number): Record<string, ReactNode> => {
    const held = w.flag === "hold";
    const draggable = canDrag && !held && w.priority !== "";
    return {
      handle: draggable ? (
        <span
          draggable
          title="Drag to reorder"
          onClick={(e) => e.stopPropagation()}
          onDragStart={(e: DragEvent<HTMLSpanElement>) => {
            dragId.current = w.wo;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", w.wo);
            const row = (e.currentTarget as HTMLElement).closest("[data-row]");
            if (row) e.dataTransfer.setDragImage(row, 8, rowH / 2);
          }}
          onDragEnd={() => { dragId.current = null; setDragOver(null); }}
          className="cursor-grab select-none text-label font-normal tracking-normal text-line-strong"
        >
          ⋮⋮
        </span>
      ) : null,
      pr: <span className={cx(grid && "w-full text-right")}>{w.priority || (grid ? i + 1 : "")}</span>,
      wo: <b className="whitespace-nowrap">{w.wo}</b>,
      type: <TypeTag type={w.type} />,
      cs: (
        // No tags beside the name (D204): a job on hold is a grey row; the rest is on the WO page.
        <span className="truncate">{w.customer} — {w.site}</span>
      ),
      // Engineer, QC, status, due and hold are edited right in the row (N58, N74); the rest are read-only.
      eng: <span onClick={stop}>{w.eng || !can.fields ? <PersonCell w={w} role="eng" size={av} disabled={!can.fields} /> : <AssignMenu w={w} size={av} />}</span>,
      qc: <span onClick={stop}>{w.qc || can.fields ? <PersonCell w={w} role="qc" size={av} disabled={!can.fields} /> : null}</span>,
      // Billing columns on the WO Log (D194): dates and invoice numbers only, no amounts.
      delivered: <span className="whitespace-nowrap">{w.status === "Delivered" || w.status === "Closed" ? w.due : "—"}</span>,
      invoice: <span className="truncate">{invoicesOf(w, billing).map((x) => `#${x.no}`).join(", ") || "—"}</span>,
      invoiceDate: <span className="truncate">{invoicesOf(w, billing).map((x) => x.date).join(", ") || "—"}</span>,
      billingComment: <BillingCommentCell w={w} />,
      billing: <BillingRowActions w={w} />,
      status: <span className="min-w-0" onClick={stop}><StatusPicker w={w} size="sm" /></span>,
      days: <span className={cx(w.days > 14 && "font-bold text-danger")}>{w.days}</span>,
      due: can.fields ? (
        <span onClick={stop}>
          <DueMenu w={w} trigger={(t) => <button type="button" onClick={t} title="Change the client due date" className={cx("whitespace-nowrap rounded-[3px] px-0.5 hover:bg-mist hover:shadow-[inset_0_0_0_1px_var(--border-strong)]", w.dueLate && "font-bold text-danger")}>{w.due}</button>} />
        </span>
      ) : <span className={cx("whitespace-nowrap", w.dueLate && "font-bold text-danger")}>{w.due}</span>,
      menu: can.fields ? (
        <span onClick={stop}>
          <HoldMenu w={w} trigger={(t) => <button type="button" onClick={t} aria-label={`More on ${w.wo}`} title={held ? "Take off hold" : "Put on hold"} className="rounded-full px-1 text-muted hover:bg-mist hover:text-ink">⋯</button>} />
        </span>
      ) : null,
      ...Object.fromEntries([...FIELD_KEYS].filter((k) => keys.includes(k)).map((k) => {
        const v = fieldValue(w, k as FieldKey, edits);
        return [k, <span key={k} className={cx("truncate", v ? "text-ink" : "text-muted")} title={v}>{v || "—"}</span>];
      })),
      next: <span onClick={stop} className="min-w-0"><NextSteps w={w} variant="cell" /></span>,
      hours: <span>{w.hours || "—"}</span>,
      note: <span className="truncate text-small text-muted">{w.note}</span>,
    };
  };

  return (
    // No scroll box of its own: the page scrolls, like a sheet, and the header row stays frozen at the top.
    // overflow-clip (not auto) keeps the rounded corners without making this a scroll container, so sticky still works.
    <div style={{ minWidth }} className={cx("overflow-clip border bg-surface", grid ? "rounded-input border-line-strong" : "rounded-card border-line")}>
      <div>
        <div
          style={{ gridTemplateColumns: template }}
          className={cx(
            "sticky top-0 z-[2] grid items-center border-b bg-sunken text-label uppercase tracking-[.06em] text-muted",
            grid ? "h-7 border-line-strong" : "h-8 gap-x-2.5 border-line px-3",
          )}
        >
          {keys.map((k) => (
            <span key={k} className={cellCls(k)}>
              {k === "handle" || k === "menu" || k === "billing" ? null : <HeadCell k={k} sort={sort} onSort={onSort} filter={filterFor(k)} />}
            </span>
          ))}
        </div>

        {groups.map((g) => {
          const isCollapsed = collapsed.has(g.key);
          return (
            <div key={g.key}>
              {grouped && (
                <button
                  onClick={() => onToggle(g.key)}
                  className={cx(
                    "sticky left-0 z-[1] flex w-full items-center gap-2.5 border-b text-left",
                    grid ? "top-7 h-8 border-line-strong bg-[color:var(--holder-none-bg)] px-2" : "top-8 h-10 border-line bg-canvas px-3",
                  )}
                >
                  {isCollapsed ? <ChevronRight size={15} strokeWidth={2} className="text-muted" /> : <ChevronDown size={15} strokeWidth={2} className="text-muted" />}
                  <GroupLabel g={g} />
                  <span className="text-small text-muted">{plural(g.rows.length, "job")}</span>
                  <span className="flex-1" />
                  {groupMeta?.(g)}
                </button>
              )}
              {!isCollapsed && g.rows.map((w, i) => {
                const held = w.flag === "hold";
                const selected = w.wo === sel;
                const draggable = canDrag && !held && w.priority !== "";
                const c = cells(w, i);
                // WO Log rows keep the Excel colours: pink = delivered, ready to invoice; green = closed; grey = cancelled.
                const tint = !register ? undefined : w.status === "Delivered" ? "var(--row-invoice)" : w.status === "Closed" ? "var(--success-bg)" : undefined;
                return (
                  <div
                    key={w.wo}
                    data-row
                    onClick={() => onSelect(w.wo)}
                    onDoubleClick={() => onOpen(w.wo)}
                    onDragOver={(e) => { if (dragId.current && draggable) { e.preventDefault(); setDragOver(w.wo); } }}
                    onDragLeave={() => setDragOver((d) => (d === w.wo ? null : d))}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = dragId.current;
                      dragId.current = null;
                      setDragOver(null);
                      if (id && id !== w.wo) onReorder(id, w.wo);
                    }}
                    style={{ gridTemplateColumns: template, height: rowH, background: selected ? undefined : tint }}
                    className={cx(
                      "grid cursor-pointer items-center border-b hover:bg-mist",
                      grid ? "border-line-row" : "gap-x-2.5 border-line-row px-3",
                      held || w.status === "Cancelled" ? "text-muted" : "text-ink",
                      selected ? "bg-selected shadow-[inset_2px_0_0_var(--usg-green)]" : held ? "bg-hold" : grid && i % 2 ? "bg-[color:var(--row-hold)]" : "bg-surface",
                      dragOver === w.wo && "shadow-[inset_0_2px_0_var(--usg-green)]",
                    )}
                  >
                    {keys.map((k) => <span key={k} className={cellCls(k)}>{c[k]}</span>)}
                  </div>
                );
              })}
              {!isCollapsed && grouped && g.rows.length === 0 && (
                <div className={cx("border-b border-line-row text-small italic text-muted", grid ? "px-3 py-1.5" : "px-10 py-2.5")}>
                  {g.kind === "engineer" ? "Nothing assigned · has room" : "None right now"}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * A column heading. Click the name to sort (↑, ↓, back to priority), like Excel. Where the column can be
 * filtered, ▾ opens the filter: the values to tick, plus the sort choices. A filtered heading turns green.
 */
function HeadCell({ k, sort, onSort, filter }: { k: string; sort: SortKey; onSort: (s: SortKey) => void; filter?: HeadFilter }) {
  const p = parseSort(sort);
  const col = (k === "pr" ? "priority" : k) as ColKey | "wo" | "priority";
  const on = p.col === col || (k === "pr" && p.col === "priority");
  const right = RIGHT.has(k);
  const name = (
    <button
      type="button"
      onClick={() => onSort(k === "pr" ? "priority" : nextSort(sort, col as ColKey | "wo"))}
      title={k === "pr" ? "Back to priority order" : `Sort by ${HEAD[k] || k}`}
      className={cx("flex min-w-0 items-center gap-0.5 uppercase tracking-[.06em] hover:text-ink", on && k !== "pr" ? "text-ink" : "", filter?.active && "text-brand")}
    >
      <span className="truncate">{HEAD[k]}</span>
      {on && k !== "pr" && (p.dir === "asc" ? <ArrowUp size={11} strokeWidth={2.5} className="flex-none" /> : <ArrowDown size={11} strokeWidth={2.5} className="flex-none" />)}
    </button>
  );
  if (!filter) return <span className={cx("flex w-full min-w-0", right && "justify-end")}>{name}</span>;
  // The ▾ sits over the edge of the heading and shows on hover, so narrow headings keep their names. A filtered heading keeps it.
  return (
    <span className={cx("group/h relative flex w-full min-w-0 items-center", right && "justify-end", filter.active && (right ? "pl-4" : "pr-4"))}>
      {name}
      <FloatingMenu
        width={230}
        trigger={(t, open) => (
          <button type="button" onClick={t} aria-label={`Filter ${HEAD[k]}`} title={`Filter ${HEAD[k]}`}
            className={cx(
              "absolute top-1/2 flex -translate-y-1/2 rounded-[3px] p-px",
              right ? "left-0" : "right-0",
              filter.active ? "bg-brand text-white" : cx("bg-sunken text-muted hover:bg-surface hover:text-ink", open ? "opacity-100" : "opacity-0 group-hover/h:opacity-100"),
            )}>
            {filter.active ? <Filter size={10} strokeWidth={2.5} /> : <Caret size={12} strokeWidth={2.25} />}
          </button>
        )}
      >
        {(close) => (
          <>
            <MenuOption onClick={() => { onSort(`${col}:asc` as SortKey); close(); }} checked={on && p.dir === "asc"}>Sort ↑</MenuOption>
            <MenuOption onClick={() => { onSort(`${col}:desc` as SortKey); close(); }} checked={on && p.dir === "desc"}>Sort ↓</MenuOption>
            {filter.sections.map((sec, i) => (
              <div key={i}>
                <MenuDivider />
                {sec.title && <MenuGroup>{sec.title}</MenuGroup>}
                {sec.options.map((o) => <MenuOption key={o.key || "none"} checked={o.checked} onClick={o.toggle}>{o.label}</MenuOption>)}
              </div>
            ))}
            {filter.active && <><MenuDivider /><MenuOption onClick={() => { filter.clear(); close(); }}>Clear filter</MenuOption></>}
          </>
        )}
      </FloatingMenu>
    </span>
  );
}

function GroupLabel({ g }: { g: Group }) {
  if (g.kind === "engineer") {
    return (
      <span className="flex items-center gap-2">
        <Avatar initials={g.initials} size={22} title={g.label} />
        <b className="text-ink">{g.label}</b>
      </span>
    );
  }
  if (g.kind === "status") {
    // Dot in the colour of who has the ball, as on the status pills.
    const b = BUCKETS.find((x) => x.key === g.key);
    const t = holderTone(b?.holder ?? "None");
    return (
      <span className="flex items-center gap-2" title={b?.hint}>
        <i className="h-2.5 w-2.5 rounded-full" style={{ background: t.dot ?? t.fg }} />
        <b className="text-ink">{g.label}</b>
      </span>
    );
  }
  return <b className="text-ink">{g.label}</b>;
}

/** Engineer header: load this week + what's on the plate. */
export function EngineerLoad({ g, compact }: { g: Group; compact?: boolean }) {
  if (g.kind !== "engineer" || !g.initials) return null;
  const h = WEEK_HOURS[g.initials] ?? 0;
  const yourMove = g.rows.filter((w) => w.holder === "Urban" && w.flag !== "hold").length;
  const waiting = g.rows.filter((w) => w.holder === "QC" || w.holder === "Customer" || w.holder === "Field").length;
  const late = g.rows.filter((w) => w.dueLate).length;
  return (
    <span className={cx("flex items-center gap-3 text-small", compact && "flex-wrap gap-x-2 gap-y-1")}>
      {!compact && <span className="text-muted">{yourMove} to do · {waiting} waiting</span>}
      {late > 0 && <span className="font-bold text-danger">{late} overdue</span>}
      <span className="num font-semibold text-ink" title="Hours logged this week (no target, D185)">{h} h this week</span>
    </span>
  );
}

// Unassigned engineer: dashed "+" opens the assign menu. On a Request Received job it offers to start, pre-ticked (D165, N53).
export function AssignMenu({ w, size = 24 }: { w: WorkOrder; size?: number }) {
  const toast = useToast();
  const all = useWorkOrders();
  const [start, setStart] = useState(true);
  const rr = w.status === "Request Received";
  return (
    <FloatingMenu
      width={250}
      trigger={(toggle) => (
        <button type="button" aria-label={`Assign an engineer to ${w.wo}`} onClick={toggle} className="flex rounded-full">
          <Avatar size={size} />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuGroup>Assign engineer</MenuGroup>
          {ENGINEERS.map((p) => {
            const jobs = all.filter((x) => x.eng === p.initials && !isDone(x.status)).length;
            return (
              <MenuOption
                key={p.initials}
                right={`${plural(jobs, "job")} · ${WEEK_HOURS[p.initials] ?? 0} h`}
                onClick={() => {
                  close();
                  const started = rr && start;
                  const patch: Partial<WorkOrder> = { eng: p.initials };
                  if (started) Object.assign(patch, { status: STARTED_STATUS, holder: "Urban", days: 0, next: nextAfterStart(w) });
                  const undo = patchWO(w.wo, patch);
                  toast.show(`Assigned ${p.name} to ${w.wo}${started ? " · started" : ""}`, undo);
                }}
              >
                {p.name}
              </MenuOption>
            );
          })}
          {rr && (
            <>
              <MenuDivider />
              <div className="px-3 py-1.5 text-small">
                <Checkbox checked={start} onChange={setStart} label={<span className="text-ink">Start it now · moves to {STARTED_STATUS}</span>} />
              </div>
            </>
          )}
        </>
      )}
    </FloatingMenu>
  );
}
