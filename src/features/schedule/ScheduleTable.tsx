import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { WorkOrder } from "@/mock/data";
import { useActions } from "@/app/actions";
import { Avatar, Checkbox, Flag, NextStepButton, StageTrack, StatusPill, TypeTag, cx, holderTone, useToast, type FlagKind } from "@/ui";
import { ENGINEERS, STARTED_STATUS, nextAfterStart, personName } from "@/features/work-order/data";
import { FloatingMenu, MenuDivider, MenuGroup, MenuOption } from "@/features/work-order/FloatingMenu";
import { patchWO, useWorkOrders, type RankedWO } from "@/features/work-order/store";
import { WEEK_HOURS, type ColKey, type Group } from "./model";

export type Look = "clean" | "grid";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

// Column widths. "grid" is the spreadsheet look: wider cells because each has its own padding and border.
const W: Record<Look, Record<string, string>> = {
  clean: { handle: "16px", pr: "24px", wo: "92px", type: "44px", cs: "minmax(0,1.7fr)", eng: "28px", qc: "28px", stage: "86px", status: "minmax(0,1.4fr)", days: "40px", due: "58px", next: "150px", hours: "48px", note: "minmax(0,1.2fr)" },
  grid: { handle: "22px", pr: "34px", wo: "100px", type: "52px", cs: "minmax(0,1.7fr)", eng: "40px", qc: "40px", stage: "98px", status: "minmax(0,1.4fr)", days: "52px", due: "66px", next: "164px", hours: "60px", note: "minmax(0,1.2fr)" },
};

const HEAD: Record<string, string> = { handle: "", pr: "#", wo: "WO", type: "Type", cs: "Customer — site", eng: "Eng", qc: "QC", stage: "Stage", status: "Status", days: "Days", due: "Due", next: "Next step", hours: "Hours", note: "Latest note" };
const RIGHT = new Set(["days", "due", "hours"]);

export function ScheduleTable({ groups, look, comfortable, cols, peekOpen, sel, onSelect, onOpen, canDrag, onReorder, collapsed, onToggle, groupMeta }: {
  groups: Group[];
  look: Look;
  comfortable: boolean;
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
}) {
  const { moveNext } = useActions();
  const [dragOver, setDragOver] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);
  const grid = look === "grid";
  const keys = ["handle", "pr", "wo", ...(cols.includes("type") ? ["type"] : []), "cs", ...(["eng", "qc", "stage"] as const).filter((c) => cols.includes(c)), "status",
    ...(["days", "due", "next", "hours"] as const).filter((c) => cols.includes(c)), ...(cols.includes("note") && !peekOpen ? ["note"] : [])];
  const template = keys.map((k) => W[look][k]).join(" ");
  const rowH = grid ? (comfortable ? 34 : 28) : comfortable ? 40 : 34;
  const av = grid ? 20 : 24;
  const grouped = groups.length > 1 || groups[0]?.kind !== "none";
  const minWidth = keys.length * (grid ? 70 : 62) + 300;

  const cellCls = (k: string) =>
    cx("flex min-w-0 items-center", RIGHT.has(k) && "justify-end text-right", grid && "h-full border-r border-line-row px-2 last:border-r-0", grid && k === "handle" && "justify-center px-0");

  const cells = (w: RankedWO, i: number): Record<string, ReactNode> => {
    const held = w.flag === "hold";
    const flags: { kind: FlagKind; text: string }[] = [
      ...(w.link ? [{ kind: "linked" as const, text: w.link }] : []),
      ...(w.flag === "missing" ? [{ kind: "missing" as const, text: "MISSING 1" }] : []),
      ...(held ? [{ kind: "hold" as const, text: "ON HOLD" }] : []),
      ...(w.flag === "rev" ? [{ kind: "rev" as const, text: "REV 2" }] : []),
    ];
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
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{w.customer} — {w.site}</span>
          {flags.slice(0, 2).map((f) => <Flag key={f.kind} kind={f.kind}>{f.text}</Flag>)}
          {flags.length > 2 && <span className="text-label text-muted">+{flags.length - 2}</span>}
        </span>
      ),
      eng: w.eng ? <Avatar initials={w.eng} size={av} title={personName(w.eng)} /> : <AssignMenu w={w} size={av} />,
      qc: w.qc ? (
        <span
          title={`QC · ${personName(w.qc)}`}
          style={{ background: "var(--holder-none-fg)", width: av, height: av, lineHeight: `${av}px` }}
          className="inline-block flex-none rounded-full text-center text-[10px] font-bold text-white"
        >
          {w.qc}
        </span>
      ) : null,
      stage: <StageTrack stages={w.stages} />,
      status: <span className="min-w-0"><StatusPill status={w.status} holder={w.holder} /></span>,
      days: <span className={cx(w.days > 14 && "font-bold text-danger")}>{w.days}</span>,
      due: <span className={cx("whitespace-nowrap", w.dueLate && "font-bold text-danger")}>{w.due}</span>,
      next: w.next && !held ? <NextStepButton label={w.next} onClick={() => moveNext(w)} /> : null,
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
          {keys.map((k) => <span key={k} className={cellCls(k)}>{HEAD[k]}</span>)}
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
                    style={{ gridTemplateColumns: template, height: rowH }}
                    className={cx(
                      "grid cursor-pointer items-center border-b hover:bg-mist",
                      grid ? "border-line-row" : "gap-x-2.5 border-line-row px-3",
                      held ? "text-muted" : "text-ink",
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

function GroupLabel({ g }: { g: Group }) {
  if (g.kind === "engineer") {
    return (
      <span className="flex items-center gap-2">
        <Avatar initials={g.initials} size={22} title={g.label} />
        <b className="text-ink">{g.label}</b>
      </span>
    );
  }
  if (g.kind === "waiting") {
    // Dot in the colour of who has the ball: Urban (ready), QC (queue and review), Customer.
    const t = holderTone(g.key === "ready" ? "Urban" : g.key === "customer" ? "Customer" : "QC");
    return (
      <span className="flex items-center gap-2">
        <i className="h-2.5 w-2.5 rounded-full" style={{ background: t.dot ?? t.fg }} />
        <b className="text-ink">{g.label}</b>
      </span>
    );
  }
  return <b className="text-ink">{g.label}</b>;
}

/** Engineer header: load this week + what's on the plate. Shared by rows and the column board. */
export function EngineerLoad({ g, compact }: { g: Group; compact?: boolean }) {
  if (g.kind !== "engineer" || !g.initials) return null;
  const h = WEEK_HOURS[g.initials] ?? 0;
  const yourMove = g.rows.filter((w) => w.holder === "Urban" && w.flag !== "hold").length;
  const waiting = g.rows.filter((w) => w.holder === "QC" || w.holder === "Customer" || w.holder === "Field").length;
  const late = g.rows.filter((w) => w.dueLate).length;
  const over = h > 40;
  return (
    <span className={cx("flex items-center gap-3 text-small", compact && "flex-wrap gap-x-2 gap-y-1")}>
      {!compact && <span className="text-muted">{yourMove} to do · {waiting} waiting</span>}
      {late > 0 && <span className="font-bold text-danger">{late} overdue</span>}
      <span className="flex items-center gap-1.5" title="Hours logged this week vs 40">
        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-sunken">
          <i className="block h-full rounded-full" style={{ width: `${Math.min(100, (h / 40) * 100)}%`, background: over ? "var(--danger)" : "var(--chart-1)" }} />
        </span>
        <span className={cx("num font-semibold", over ? "text-danger" : "text-ink")}>{h} h</span>
      </span>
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
            const jobs = all.filter((x) => x.eng === p.initials && x.status !== "Delivered").length;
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
