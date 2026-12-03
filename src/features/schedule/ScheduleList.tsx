import { useEffect, useRef, useState, type DragEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { WO_TYPES, type WorkOrder } from "@/mock/data";
import { useActions } from "@/app/actions";
import { usePersona } from "@/app/mockup";
import {
  Avatar, Button, Checkbox, Flag, FilterChip, NextStepButton, PageHeader, Popover, StageTrack, StatusPill, TypeTag, cx, useToast,
  type FlagKind,
} from "@/ui";
import { ENGINEERS, STARTED_STATUS, nextAfterStart, personName } from "@/features/work-order/data";
import { FloatingMenu, MenuDivider, MenuGroup, MenuOption } from "@/features/work-order/FloatingMenu";
import { patchWO, rank, setOrder, useWOState, useWorkOrders, type RankedWO } from "@/features/work-order/store";
import { WOPeek } from "@/features/work-order/WOPeek";
import { woPath } from "@/features/work-order/WorkOrderPage";

// One table with saved views (README §2, N56/N57). The view lives in the URL (?view=) so Home can deep-link.
type ViewKey = "call" | "mine" | "unassigned" | "qc" | "customer" | "billing" | "all";
const VIEWS: { key: ViewKey; label: string; counted?: boolean }[] = [
  { key: "call", label: "Morning call" },
  { key: "mine", label: "My queue" },
  { key: "unassigned", label: "Unassigned", counted: true },
  { key: "qc", label: "With QC", counted: true },
  { key: "customer", label: "With customer", counted: true },
  { key: "billing", label: "Billing queue", counted: true },
  { key: "all", label: "All WOs" },
];

type QuickKey = "overdue" | "stuck" | "missing";
const QUICK: { key: QuickKey; label: string; test: (w: WorkOrder) => boolean }[] = [
  { key: "overdue", label: "Overdue", test: (w) => w.dueLate },
  { key: "stuck", label: "Over 14 days in status", test: (w) => w.days > 14 },
  { key: "missing", label: "Missing info", test: (w) => w.flag === "missing" },
];

// Grid columns copied from the handoff mock-up. The Latest note column drops while the peek panel is open.
const COLS_PEEK = "16px 24px 92px 44px minmax(0,1.7fr) 28px 28px 86px minmax(0,1.4fr) 40px 58px 150px";
const COLS = `${COLS_PEEK} minmax(0,1.2fr)`;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function ScheduleList({ register }: { register?: boolean }) {
  const [params, setParams] = useSearchParams();
  const persona = usePersona();
  const nav = useNavigate();
  const toast = useToast();
  const { moveNext } = useActions();
  const all = useWorkOrders();
  const { order } = useWOState();

  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState(() => params.get("q") ?? ""); // ?q= comes from the search palette
  const qParam = params.get("q");
  useEffect(() => { if (qParam !== null) setQ(qParam); }, [qParam]);
  const [engF, setEngF] = useState<string[]>([]);
  const [typeF, setTypeF] = useState<string[]>([]);
  const [quick, setQuick] = useState<QuickKey[]>([]);
  const [comfortable, setComfortable] = useState(false);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);

  const raw = params.get("view") as ViewKey | null;
  const view: ViewKey = VIEWS.some((v) => v.key === raw) ? raw! : register ? "all" : "call";
  const setView = (k: ViewKey) => { params.set("view", k); setParams(params); };

  // Lists per view. Active views are in priority order; Delivered jobs only appear in Billing queue and All WOs.
  const ranked = rank(all, order);
  const delivered: RankedWO[] = all.filter((w) => w.status === "Delivered").map((w) => ({ ...w, priority: "" }));
  const lists: Record<ViewKey, RankedWO[]> = {
    call: ranked,
    mine: ranked.filter((w) => w.eng === persona.initials || w.qc === persona.initials),
    unassigned: ranked.filter((w) => !w.eng),
    qc: ranked.filter((w) => w.holder === "QC"),
    customer: ranked.filter((w) => w.holder === "Customer"),
    billing: [...delivered].sort((a, b) => b.days - a.days),
    all: [...ranked, ...delivered],
  };
  const byPriority = view !== "billing";

  const text = q.trim().toLowerCase();
  const rows = lists[view].filter(
    (w) =>
      (!text || [w.wo, w.customer, w.site].some((s) => s.toLowerCase().includes(text))) &&
      (!engF.length || engF.includes(w.eng)) &&
      (!typeF.length || typeF.includes(w.type)) &&
      quick.every((k) => QUICK.find((x) => x.key === k)!.test(w)),
  );
  const anyFilter = !!text || engF.length > 0 || typeF.length > 0 || quick.length > 0;

  const peek = sel ? [...ranked, ...delivered].find((w) => w.wo === sel) : undefined;
  const open = (id: string) => nav(woPath(id));

  useEffect(() => {
    if (!sel) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(null); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [sel]);

  // Drag ⋮⋮ to reorder; the app renumbers 1–N (D51).
  const drop = (target: string) => {
    const id = dragId.current;
    dragId.current = null;
    setDragOver(null);
    if (!id || id === target) return;
    const live = ranked.filter((w) => w.flag !== "hold").map((w) => w.wo);
    const from = live.indexOf(id);
    const to = live.indexOf(target);
    if (from < 0 || to < 0) return;
    live.splice(from, 1);
    live.splice(to, 0, id);
    const undo = setOrder(live);
    toast.show(`Moved ${id} to priority ${to + 1}`, undo);
  };

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const engLabel = engF.map((e) => (e ? e : "Unassigned")).join(", ");
  const cols = peek ? COLS_PEEK : COLS;
  const rowH = comfortable ? 40 : 34;
  const engOptions = [...ENGINEERS.map((p) => ({ key: p.initials, label: p.name })), { key: "", label: "Unassigned" }];

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <PageHeader
          title={register ? "Work orders" : "Schedule"}
          meta={`${plural(rows.length, "job")} · ${byPriority ? "sorted by priority" : "longest since delivery first"}`}
          actions={
            <>
              <Popover
                align="right"
                trigger={(t) => <Button size="sm" onClick={t}>{comfortable ? "Comfortable" : "Compact"} ▾</Button>}
              >
                {(close) => (
                  <>
                    <MenuOption checked={!comfortable} onClick={() => { setComfortable(false); close(); }}>Compact</MenuOption>
                    <MenuOption checked={comfortable} onClick={() => { setComfortable(true); close(); }}>Comfortable</MenuOption>
                  </>
                )}
              </Popover>
              <Button size="sm" onClick={() => toast.show("Choosing columns is not in the mock-up yet")}>Columns</Button>
              <Button size="sm" onClick={() => toast.show("Mock-up: export is not built yet")}>Export</Button>
            </>
          }
        >
          <div role="tablist" className="no-scrollbar flex gap-0.5 overflow-x-auto border-b border-line">
            {VIEWS.map((v) => {
              const on = v.key === view;
              return (
                <button
                  key={v.key}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setView(v.key)}
                  className={cx(
                    "-mb-px flex-none whitespace-nowrap border-b-2 px-3 py-2 text-body transition-colors",
                    on ? "border-brand font-bold text-brand" : "border-transparent font-medium text-slate hover:text-brand",
                  )}
                >
                  {v.label}
                  {v.counted && <span className="ml-1 font-semibold text-muted">{lists[v.key].length}</span>}
                </button>
              );
            })}
            <button onClick={() => toast.show("View saved as “My view”")} className="flex-none whitespace-nowrap px-3 py-2 text-body text-muted hover:text-brand">
              + Save view
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter rows…"
              aria-label="Filter rows by WO#, customer or site"
              className={cx(
                "h-7 w-[220px] rounded-input border bg-surface px-2.5 text-small text-ink placeholder:text-muted",
                "focus:border-[1.5px] focus:border-brand focus:shadow-[0_0_0_3px_var(--success-bg)] focus:outline-none",
                text ? "border-brand" : "border-line",
              )}
            />
            <Popover trigger={(t) => <FilterChip active={engF.length > 0} onClick={t}>{engF.length ? `Engineer: ${engLabel}` : "Engineer"} ▾</FilterChip>}>
              {() => (
                <>
                  {engOptions.map((o) => (
                    <MenuOption key={o.key || "none"} checked={engF.includes(o.key)} onClick={() => setEngF(toggle(engF, o.key))}>{o.label}</MenuOption>
                  ))}
                  {engF.length > 0 && <><MenuDivider /><MenuOption onClick={() => setEngF([])}>Clear</MenuOption></>}
                </>
              )}
            </Popover>
            <Popover trigger={(t) => <FilterChip active={typeF.length > 0} onClick={t}>{typeF.length ? `Type: ${typeF.join(", ")}` : "Type"} ▾</FilterChip>}>
              {() => (
                <>
                  {WO_TYPES.map((ty) => (
                    <MenuOption key={ty} checked={typeF.includes(ty)} onClick={() => setTypeF(toggle(typeF, ty))}>{ty}</MenuOption>
                  ))}
                  {typeF.length > 0 && <><MenuDivider /><MenuOption onClick={() => setTypeF([])}>Clear</MenuOption></>}
                </>
              )}
            </Popover>
            {quick.map((k) => (
              <FilterChip key={k} active onClick={() => setQuick(quick.filter((x) => x !== k))}>
                {QUICK.find((x) => x.key === k)!.label} ✕
              </FilterChip>
            ))}
            <Popover trigger={(t) => <FilterChip dashed onClick={t}>+ Filter</FilterChip>}>
              {(close) => (
                <>
                  {QUICK.map((f) => (
                    <MenuOption key={f.key} checked={quick.includes(f.key)} onClick={() => { setQuick(toggle(quick, f.key) as QuickKey[]); close(); }}>{f.label}</MenuOption>
                  ))}
                </>
              )}
            </Popover>
            {anyFilter && (
              <button onClick={() => { setQ(""); setEngF([]); setTypeF([]); setQuick([]); }} className="text-small font-semibold text-brand hover:text-brand-dark">
                Clear all
              </button>
            )}
          </div>
        </PageHeader>

        <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-3">
          <div className="min-h-0 overflow-auto rounded-card border border-line bg-surface">
            <div style={{ minWidth: peek ? 860 : 1080 }}>
              <div
                style={{ gridTemplateColumns: cols }}
                className="sticky top-0 z-[1] grid h-8 items-center gap-x-2.5 border-b border-line bg-sunken px-3 text-label uppercase tracking-[.06em] text-muted"
              >
                <span /><span>#</span><span>WO</span><span>Type</span><span>Customer — site</span><span>Eng</span><span>QC</span><span>Stage</span><span>Status</span>
                <span className="text-right">Days</span><span className="text-right">Due</span><span>Next step</span>
                {!peek && <span>Latest note</span>}
              </div>

              {rows.map((w) => {
                const held = w.flag === "hold";
                const selected = w.wo === sel;
                const draggable = byPriority && !held && w.priority !== "";
                const flags: { kind: FlagKind; text: string }[] = [
                  ...(w.link ? [{ kind: "linked" as const, text: w.link }] : []),
                  ...(w.flag === "missing" ? [{ kind: "missing" as const, text: "MISSING 1" }] : []),
                  ...(held ? [{ kind: "hold" as const, text: "ON HOLD" }] : []),
                  ...(w.flag === "rev" ? [{ kind: "rev" as const, text: "REV 2" }] : []),
                ];
                return (
                  <div
                    key={w.wo}
                    data-row
                    onClick={() => setSel(w.wo)}
                    onDoubleClick={() => open(w.wo)}
                    onDragOver={(e) => { if (dragId.current && draggable) { e.preventDefault(); setDragOver(w.wo); } }}
                    onDragLeave={() => setDragOver((d) => (d === w.wo ? null : d))}
                    onDrop={(e) => { e.preventDefault(); drop(w.wo); }}
                    style={{ gridTemplateColumns: cols, height: rowH }}
                    className={cx(
                      "grid cursor-pointer items-center gap-x-2.5 border-b border-line-row px-3 hover:bg-mist",
                      held ? "text-muted" : "text-ink",
                      selected ? "bg-selected shadow-[inset_2px_0_0_var(--usg-green)]" : held ? "bg-hold" : "bg-surface",
                      dragOver === w.wo && "shadow-[inset_0_2px_0_var(--usg-green)]",
                    )}
                  >
                    {draggable ? (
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
                    ) : <span />}
                    <span>{w.priority}</span>
                    <b className="whitespace-nowrap">{w.wo}</b>
                    <TypeTag type={w.type} />
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate">{w.customer} — {w.site}</span>
                      {flags.slice(0, 2).map((f) => <Flag key={f.kind} kind={f.kind}>{f.text}</Flag>)}
                    </span>
                    {w.eng ? <Avatar initials={w.eng} title={personName(w.eng)} /> : <AssignMenu w={w} />}
                    <QcAvatar initials={w.qc} />
                    <StageTrack stages={w.stages} />
                    <span className="min-w-0 justify-self-start"><StatusPill status={w.status} holder={w.holder} /></span>
                    <span className={cx("text-right", w.days > 14 && "font-bold text-danger")}>{w.days}</span>
                    <span className={cx("whitespace-nowrap text-right", w.dueLate && "font-bold text-danger")}>{w.due}</span>
                    <span className="min-w-0">{w.next && !held && <NextStepButton label={w.next} onClick={() => moveNext(w)} />}</span>
                    {!peek && <span className="truncate text-small text-muted">{w.note}</span>}
                  </div>
                );
              })}

              {rows.length === 0 && (
                <div className="px-3 py-10 text-center text-muted">
                  {anyFilter ? "No jobs match these filters." : view === "mine" ? "Nothing in your queue." : "No jobs in this view."}
                </div>
              )}
            </div>
          </div>
          <div className="mt-2 flex-none text-small text-muted">
            {byPriority
              ? "Drag ⋮⋮ to reorder; the app renumbers 1–N. On-hold jobs drop out of the numbering. Click a row to peek, double-click to open."
              : "Click a row to peek, double-click to open."}
          </div>
        </div>
      </main>

      {peek && <WOPeek w={peek} onClose={() => setSel(null)} onOpen={() => open(peek.wo)} />}
    </div>
  );
}

function QcAvatar({ initials }: { initials: string }) {
  if (!initials) return <span />;
  return (
    <span
      title={`QC · ${personName(initials)}`}
      style={{ background: "var(--holder-none-fg)" }}
      className="inline-block h-6 w-6 flex-none rounded-full text-center text-[10px] font-bold leading-6 text-white"
    >
      {initials}
    </span>
  );
}

// Unassigned engineer: dashed "+" opens the assign menu. On a Request Received job it offers to start, pre-ticked (D165, N53).
function AssignMenu({ w }: { w: WorkOrder }) {
  const toast = useToast();
  const all = useWorkOrders();
  const [start, setStart] = useState(true);
  const rr = w.status === "Request Received";
  return (
    <FloatingMenu
      width={250}
      trigger={(toggle) => (
        <button type="button" aria-label={`Assign an engineer to ${w.wo}`} onClick={toggle} className="flex rounded-full">
          <Avatar />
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
                right={plural(jobs, "job")}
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
