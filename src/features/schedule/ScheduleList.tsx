import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { WO_TYPES } from "@/mock/data";
import { usePersona } from "@/app/mockup";
import { Avatar, Button, Dialog, Field, FilterChip, PageHeader, Popover, Segmented, Switch, TextInput, cx, useToast } from "@/ui";
import { ENGINEERS } from "@/features/work-order/data";
import { MenuDivider, MenuGroup, MenuOption } from "@/features/work-order/FloatingMenu";
import { rank, setOrder, useWOState, useWorkOrders, type RankedWO } from "@/features/work-order/store";
import { WOPeek } from "@/features/work-order/WOPeek";
import { woPath } from "@/features/work-order/WorkOrderPage";
import {
  ALL_COLS, QUICK, REGISTER_VIEWS, SCHEDULE_VIEWS, VIEW_ALIASES, dueKey, groupRows, loadCustom, saveCustom,
  type ColKey, type Group, type GroupKey, type QuickKey, type SortKey, type ViewDef, type ViewState,
} from "./model";
import { EngineerLoad, ScheduleTable, type Look } from "./ScheduleTable";
import { PlatesBoard } from "./PlatesBoard";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const GROUPS: { key: GroupKey; label: string }[] = [
  { key: "none", label: "No grouping" }, { key: "engineer", label: "Engineer" }, { key: "waiting", label: "Waiting on" },
  { key: "customer", label: "Customer" }, { key: "type", label: "WO type" }, { key: "stage", label: "Stage" },
];
const SORTS: { key: SortKey; label: string }[] = [
  { key: "priority", label: "Priority" }, { key: "due", label: "Client due, soonest" }, { key: "days", label: "Days in status, longest" },
];
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function ScheduleList({ register, look = "clean" }: { register?: boolean; look?: Look }) {
  const [params, setParams] = useSearchParams();
  const persona = usePersona();
  const nav = useNavigate();
  const toast = useToast();
  const all = useWorkOrders();
  const { order } = useWOState();

  // ---------- Views ----------
  const builtIn = register ? REGISTER_VIEWS : SCHEDULE_VIEWS;
  const [custom, setCustom] = useState<ViewDef[]>(() => loadCustom(!!register));
  const views = [...builtIn, ...custom];
  const rawKey = params.get("view") ?? "";
  const viewKey = views.some((v) => v.key === rawKey) ? rawKey : VIEW_ALIASES[rawKey] && !register ? VIEW_ALIASES[rawKey] : builtIn[0].key;
  const view = views.find((v) => v.key === viewKey)!;
  const [state, setState] = useState<ViewState>(view.state);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [walk, setWalk] = useState<number | null>(null);
  useEffect(() => { setState(view.state); setCollapsed(new Set()); setWalk(null); }, [viewKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Partial<ViewState>) => setState((s) => ({ ...s, ...patch }));
  const goView = (k: string) => { params.set("view", k); params.delete("q"); setParams(params); };
  const dirty = JSON.stringify(state) !== JSON.stringify(view.state);

  // ---------- Page state ----------
  const [q, setQ] = useState(() => params.get("q") ?? ""); // ?q= comes from the search palette
  const qParam = params.get("q");
  useEffect(() => { if (qParam !== null) setQ(qParam); }, [qParam]);
  const [sel, setSel] = useState<string | null>(null);
  const [comfortable, setComfortable] = useState(false);
  const [saving, setSaving] = useState(false);

  // ---------- Rows ----------
  const ranked = rank(all, order);
  const delivered: RankedWO[] = all.filter((w) => w.status === "Delivered").map((w) => ({ ...w, priority: "" }));
  const scoped: RankedWO[] =
    state.scope === "mine" ? ranked.filter((w) => w.eng === persona.initials || w.qc === persona.initials)
    : state.scope === "delivered" ? delivered
    : state.scope === "all" ? [...ranked, ...delivered]
    : ranked;
  const text = q.trim().toLowerCase();
  const filtered = scoped.filter(
    (w) =>
      (!text || [w.wo, w.customer, w.site].some((s) => s.toLowerCase().includes(text))) &&
      (!state.eng.length || state.eng.includes(w.eng)) &&
      (!state.type.length || state.type.includes(w.type)) &&
      (!state.customer.length || state.customer.includes(w.customer)) &&
      state.quick.every((k) => QUICK.find((x) => x.key === k)!.test(w)),
  );
  const rows =
    state.sort === "due" ? [...filtered].sort((a, b) => Number(b.dueLate) - Number(a.dueLate) || dueKey(a.due) - dueKey(b.due))
    : state.sort === "days" ? [...filtered].sort((a, b) => b.days - a.days)
    : filtered;
  const groups = useMemo(() => groupRows(rows, state.group), [rows, state.group]);
  const grouped = state.group !== "none";
  const walkAt = walk === null ? null : Math.min(walk, groups.length - 1);
  const shownGroups = walkAt !== null && grouped ? [groups[walkAt]] : groups;
  const jobCount = state.group === "waiting" ? groups.reduce((n, g) => n + g.rows.length, 0) : rows.length;

  const peek = sel ? [...ranked, ...delivered].find((w) => w.wo === sel) : undefined;
  const open = (id: string) => nav(woPath(id));
  const anyFilter = !!text || state.eng.length + state.type.length + state.customer.length + state.quick.length > 0;
  const customers = [...new Set(scoped.map((w) => w.customer))].sort();
  const engOptions = [...ENGINEERS.map((p) => ({ key: p.initials, label: p.name })), { key: "", label: "Unassigned" }];
  const canDrag = state.sort === "priority" && state.scope !== "delivered";
  const board = state.group === "engineer" && state.layout === "columns";

  // Keyboard: Esc closes the peek or ends the walk-through; ← → step through groups while walking.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "Escape") { if (sel) setSel(null); else setWalk(null); }
      if (walk !== null && e.key === "ArrowRight") setWalk((n) => Math.min((n ?? 0) + 1, groups.length - 1));
      if (walk !== null && e.key === "ArrowLeft") setWalk((n) => Math.max((n ?? 0) - 1, 0));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [sel, walk, groups.length]);

  // Drag ⋮⋮ to reorder; the app renumbers 1–N (D51).
  const reorder = (id: string, target: string) => {
    const live = ranked.filter((w) => w.flag !== "hold").map((w) => w.wo);
    const from = live.indexOf(id);
    const to = live.indexOf(target);
    if (from < 0 || to < 0) return;
    live.splice(from, 1);
    live.splice(to, 0, id);
    toast.show(`Moved ${id} to priority ${to + 1}`, setOrder(live));
  };

  const persist = (list: ViewDef[]) => { setCustom(list); saveCustom(!!register, list); };
  const saveView = (label: string, shared: boolean) => {
    const key = `v${Date.now().toString(36)}`;
    persist([...custom, { key, label, state, custom: true, shared, hint: shared ? "Saved view · shared with the team" : "Saved view · only you see it" }]);
    setSaving(false);
    goView(key);
    toast.show(`Saved “${label}”`);
  };
  const deleteView = (v: ViewDef) => {
    const before = custom;
    persist(custom.filter((x) => x.key !== v.key));
    goView(builtIn[0].key);
    toast.show(`Deleted “${v.label}”`, () => persist(before));
  };

  const groupMeta = (g: Group) => {
    if (g.kind === "engineer") return <EngineerLoad g={g} />;
    if (g.kind === "waiting" && g.key !== "queue" && g.rows.length) {
      const longest = Math.max(...g.rows.map((w) => w.days));
      return <span className={cx("text-small", longest > 14 ? "font-bold text-danger" : "text-muted")}>longest {longest} d</span>;
    }
    return null;
  };

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <PageHeader
          title={register ? "Work orders" : "Schedule"}
          meta={`${plural(jobCount, "job")} · ${view.hint}`}
          actions={
            <>
              <Popover align="right" trigger={(t) => <Button size="sm" onClick={t}>{comfortable ? "Comfortable" : "Compact"} ▾</Button>}>
                {(close) => (
                  <>
                    <MenuOption checked={!comfortable} onClick={() => { setComfortable(false); close(); }}>Compact</MenuOption>
                    <MenuOption checked={comfortable} onClick={() => { setComfortable(true); close(); }}>Comfortable</MenuOption>
                  </>
                )}
              </Popover>
              <Popover align="right" trigger={(t) => <Button size="sm" onClick={t}>Columns ▾</Button>}>
                {() => (
                  <>
                    <MenuGroup>Show columns</MenuGroup>
                    {ALL_COLS.map((c) => (
                      <MenuOption key={c.key} checked={state.cols.includes(c.key)} onClick={() => set({ cols: toggle<ColKey>(state.cols, c.key) })}>{c.label}</MenuOption>
                    ))}
                  </>
                )}
              </Popover>
              <Button size="sm" onClick={() => toast.show("Mock-up: export is not built yet")}>Export</Button>
            </>
          }
        >
          {/* Views: built-in first, then saved ones */}
          <div role="tablist" className="no-scrollbar flex items-center gap-0.5 overflow-x-auto border-b border-line">
            {views.map((v) => {
              const on = v.key === viewKey;
              return (
                <span key={v.key} className={cx("-mb-px flex flex-none items-center border-b-2", on ? "border-brand" : "border-transparent")}>
                  <button
                    role="tab"
                    aria-selected={on}
                    title={v.hint}
                    onClick={() => goView(v.key)}
                    className={cx("whitespace-nowrap px-3 py-2 text-body transition-colors", on ? "font-bold text-brand" : "font-medium text-slate hover:text-brand")}
                  >
                    {v.label}
                    {v.custom && <span className="ml-1.5 text-label font-semibold normal-case tracking-normal text-muted">{v.shared ? "shared" : "mine"}</span>}
                  </button>
                  {v.custom && on && (
                    <button aria-label={`Delete ${v.label}`} onClick={() => deleteView(v)} className="-ml-2 mr-1 rounded-full p-0.5 text-muted hover:bg-mist hover:text-danger">
                      <X size={13} strokeWidth={2} />
                    </button>
                  )}
                </span>
              );
            })}
            <button onClick={() => setSaving(true)} className="flex-none whitespace-nowrap px-3 py-2 text-body text-muted hover:text-brand">+ Save view</button>
          </div>

          {/* Filters left; how to lay it out right */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter rows…"
              aria-label="Filter rows by WO#, customer or site"
              className={cx(
                "h-7 w-[200px] rounded-input border bg-surface px-2.5 text-small text-ink placeholder:text-muted",
                "focus:border-[1.5px] focus:border-brand focus:shadow-[0_0_0_3px_var(--success-bg)] focus:outline-none",
                text ? "border-brand" : "border-line",
              )}
            />
            <MultiFilter label="Engineer" options={engOptions} value={state.eng} onChange={(eng) => set({ eng })} />
            <MultiFilter label="Type" options={WO_TYPES.map((t) => ({ key: t, label: t }))} value={state.type} onChange={(type) => set({ type })} />
            <MultiFilter label="Customer" options={customers.map((c) => ({ key: c, label: c }))} value={state.customer} onChange={(customer) => set({ customer })} />
            {state.quick.map((k) => (
              <FilterChip key={k} active onClick={() => set({ quick: state.quick.filter((x) => x !== k) })}>{QUICK.find((x) => x.key === k)!.label} ✕</FilterChip>
            ))}
            <Popover trigger={(t) => <FilterChip dashed onClick={t}>+ Filter</FilterChip>}>
              {(close) => (
                <>
                  {QUICK.map((f) => (
                    <MenuOption key={f.key} checked={state.quick.includes(f.key)} onClick={() => { set({ quick: toggle<QuickKey>(state.quick, f.key) }); close(); }}>{f.label}</MenuOption>
                  ))}
                </>
              )}
            </Popover>
            {anyFilter && (
              <button onClick={() => { setQ(""); set({ eng: [], type: [], customer: [], quick: [] }); }} className="text-small font-semibold text-brand hover:text-brand-dark">Clear filters</button>
            )}

            <span className="flex-1" />

            {dirty && (
              <span className="flex items-center gap-2 text-small">
                <span className="text-muted">View changed</span>
                <button onClick={() => setSaving(true)} className="font-semibold text-brand hover:text-brand-dark">Save as view</button>
                <button onClick={() => setState(view.state)} className="font-semibold text-muted hover:text-ink">Reset</button>
              </span>
            )}
            <Popover align="right" trigger={(t) => <FilterChip active={grouped} onClick={t}>Group: {GROUPS.find((g) => g.key === state.group)!.label} ▾</FilterChip>}>
              {(close) => (
                <>
                  {GROUPS.map((g) => (
                    <MenuOption key={g.key} checked={state.group === g.key} onClick={() => { set({ group: g.key }); setWalk(null); setCollapsed(new Set()); close(); }}>{g.label}</MenuOption>
                  ))}
                </>
              )}
            </Popover>
            <Popover align="right" trigger={(t) => <FilterChip onClick={t}>Sort: {SORTS.find((s) => s.key === state.sort)!.label} ▾</FilterChip>}>
              {(close) => (
                <>
                  {SORTS.map((s) => (
                    <MenuOption key={s.key} checked={state.sort === s.key} onClick={() => { set({ sort: s.key }); close(); }}>{s.label}</MenuOption>
                  ))}
                </>
              )}
            </Popover>
            {state.group === "engineer" && (
              <Segmented
                size="sm"
                options={[{ key: "rows", label: "Rows" }, { key: "columns", label: "Columns" }] as { key: "rows" | "columns"; label: string }[]}
                value={state.layout}
                onChange={(layout) => { set({ layout }); setWalk(null); }}
              />
            )}
            {grouped && !board && walk === null && (
              <Button size="sm" variant="secondary" onClick={() => { setWalk(0); setCollapsed(new Set()); }}>Walk through ▸</Button>
            )}
          </div>
        </PageHeader>

        <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-3">
          {walkAt !== null && grouped && (
            <WalkBar
              group={groups[walkAt]}
              index={walkAt}
              total={groups.length}
              onPrev={() => setWalk(Math.max(0, walkAt - 1))}
              onNext={() => setWalk(Math.min(groups.length - 1, walkAt + 1))}
              onDone={() => setWalk(null)}
            />
          )}
          {board ? (
            <PlatesBoard groups={groups} sel={sel} onSelect={setSel} onOpen={open} />
          ) : (
            <ScheduleTable
              groups={shownGroups}
              look={look}
              comfortable={comfortable}
              cols={state.cols}
              peekOpen={!!peek}
              sel={sel}
              onSelect={setSel}
              onOpen={open}
              canDrag={canDrag}
              onReorder={reorder}
              collapsed={walk !== null ? new Set() : collapsed}
              onToggle={(k) => setCollapsed((c) => { const n = new Set(c); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
              groupMeta={groupMeta}
            />
          )}
          {rows.length === 0 && !board && (
            <div className="px-3 py-6 text-center text-muted">{anyFilter ? "No jobs match these filters." : state.scope === "mine" ? "Nothing in your queue." : "No jobs in this view."}</div>
          )}
          <div className="mt-2 flex-none text-small text-muted">
            {board
              ? "Drag a card to another engineer to reassign it. Click to peek, double-click to open."
              : canDrag
                ? "Drag ⋮⋮ to reorder; the app renumbers 1–N. Click a row to peek, double-click to open. Click a group header to fold it."
                : "Click a row to peek, double-click to open."}
          </div>
        </div>
      </main>

      {peek && <WOPeek w={peek} onClose={() => setSel(null)} onOpen={() => open(peek.wo)} />}

      <SaveViewDialog open={saving} onClose={() => setSaving(false)} onSave={saveView} suggested={dirty ? `${view.label} (mine)` : ""} />
    </div>
  );
}

function MultiFilter({ label, options, value, onChange }: { label: string; options: { key: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  const names = value.map((k) => options.find((o) => o.key === k)?.label ?? k);
  return (
    <Popover trigger={(t) => <FilterChip active={value.length > 0} onClick={t}>{value.length ? `${label}: ${names.length > 2 ? `${names.length} picked` : names.join(", ")}` : label} ▾</FilterChip>}>
      {() => (
        <>
          {options.map((o) => (
            <MenuOption key={o.key || "none"} checked={value.includes(o.key)} onClick={() => onChange(toggle(value, o.key))}>{o.label}</MenuOption>
          ))}
          {value.length > 0 && <><MenuDivider /><MenuOption onClick={() => onChange([])}>Clear</MenuOption></>}
        </>
      )}
    </Popover>
  );
}

// Morning call walk-through: one group at a time, ← → to step.
function WalkBar({ group, index, total, onPrev, onNext, onDone }: { group: Group; index: number; total: number; onPrev: () => void; onNext: () => void; onDone: () => void }) {
  return (
    <div className="mb-2 flex items-center gap-3 rounded-card border border-brand bg-brand-tint px-3 py-2">
      <span className="label-caps text-brand">Walk-through</span>
      <Button size="sm" onClick={onPrev} disabled={index === 0} icon={<ChevronLeft size={14} />}>Prev</Button>
      <span className="flex items-center gap-2">
        {group.initials && <Avatar initials={group.initials} size={22} />}
        <b className="text-ink">{group.label || "Unassigned"}</b>
        <span className="text-small text-muted">{index + 1} of {total}</span>
      </span>
      <Button size="sm" variant="primary" onClick={onNext} disabled={index === total - 1}>Next <ChevronRight size={14} /></Button>
      <span className="text-small text-muted">← → keys work too</span>
      <span className="flex-1" />
      <Button size="sm" variant="ghost" onClick={onDone}>Done</Button>
    </div>
  );
}

function SaveViewDialog({ open, onClose, onSave, suggested }: { open: boolean; onClose: () => void; onSave: (label: string, shared: boolean) => void; suggested: string }) {
  const [label, setLabel] = useState("");
  const [shared, setShared] = useState(false);
  useEffect(() => { if (open) { setLabel(suggested); setShared(false); } }, [open, suggested]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Save this view"
      subtitle={<span className="text-small text-muted">Keeps the filters, grouping, sort, layout and columns you have now.</span>}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!label.trim()} onClick={() => onSave(label.trim(), shared)}>Save view</Button>
        </>
      }
    >
      <Field label="Name" required>
        <TextInput autoFocus value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && label.trim()) onSave(label.trim(), shared); }} placeholder="e.g. Sam's NMP jobs" />
      </Field>
      <Switch on={shared} onChange={setShared} label={<span className="text-ink">Share with the team <span className="text-muted">· otherwise only you see it</span></span>} />
    </Dialog>
  );
}
