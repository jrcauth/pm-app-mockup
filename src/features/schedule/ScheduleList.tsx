import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { WO_TYPES } from "@/mock/data";
import { usePersona } from "@/app/mockup";
import { Avatar, Button, Dialog, Field, PageHeader, Popover, Switch, TextInput, cx, useToast } from "@/ui";
import { ENGINEERS } from "@/features/work-order/data";
import { MenuGroup, MenuOption } from "@/features/work-order/FloatingMenu";
import { rank, setOrder, useWOState, useWorkOrders, type RankedWO } from "@/features/work-order/store";
import { WOPeek } from "@/features/work-order/WOPeek";
import { woPath } from "@/features/work-order/WorkOrderPage";
import {
  ALL_COLS, BUCKETS, QUICK, REGISTER_VIEWS, SCHEDULE_VIEWS, VIEW_ALIASES, bucketOf, dueKey, groupRows, loadCustom, saveCustom,
  settingsOf, type Bucket, type ColKey, type Group, type QuickKey, type ViewDef, type ViewState,
} from "./model";
import { EngineerLoad, ScheduleTable } from "./ScheduleTable";
import { BarMenu, BarSmart, BarTabs, type Ctl } from "./Toolbars";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Which search-and-filter bar to show: A tabs with a filter panel, B a view menu + find box, C one smart bar + status strip. */
export type BarKind = "tabs" | "menu" | "smart";

export function ScheduleList({ register, bar = "tabs" }: { register?: boolean; bar?: BarKind }) {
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
  // Engineers land on My queue, everyone else on Morning call (07 List Views: My queue is the Engineer default).
  const home = !register && persona.key === "engineer" ? "mine" : builtIn[0].key;
  const rawKey = params.get("view") ?? "";
  const alias = !register ? VIEW_ALIASES[rawKey] : undefined;
  const viewKey = views.some((v) => v.key === rawKey) ? rawKey : alias ? alias.view : home;
  const view = views.find((v) => v.key === viewKey)!;
  const [state, setState] = useState<ViewState>(() => ({ ...view.state, ...alias?.patch }));
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [walk, setWalk] = useState<number | null>(null);
  useEffect(() => { setState({ ...view.state, ...alias?.patch }); setCollapsed(new Set()); setWalk(null); }, [rawKey, viewKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Partial<ViewState>) => setState((s) => ({ ...s, ...patch }));
  const goView = (k: string) => { params.set("view", k); params.delete("q"); setParams(params); setQ(""); };
  const dirty = JSON.stringify(state) !== JSON.stringify(view.state);

  // ---------- Page state ----------
  const [q, setQ] = useState(() => params.get("q") ?? ""); // ?q= comes from the search in the top bar
  const qParam = params.get("q");
  useEffect(() => { if (qParam !== null) setQ(qParam); }, [qParam]);
  const [sel, setSel] = useState<string | null>(null);
  const [saving, setSaving] = useState(() => params.get("save") === "open"); // ?save=open shows the Save box (for screenshots)

  // ---------- Rows ----------
  const ranked = rank(all, order);
  const delivered: RankedWO[] = all.filter((w) => w.status === "Delivered").map((w) => ({ ...w, priority: "" }));
  const scoped: RankedWO[] =
    state.scope === "mine" ? ranked.filter((w) => w.eng === persona.initials || w.qc === persona.initials)
    : state.scope === "delivered" ? delivered
    : state.scope === "all" ? [...ranked, ...delivered]
    : ranked;
  const text = q.trim().toLowerCase();
  const passes = (w: RankedWO, skip?: "status" | QuickKey) =>
    (!text || [w.wo, w.customer, w.site].some((s) => s.toLowerCase().includes(text))) &&
    (!state.eng.length || state.eng.includes(w.eng)) &&
    (!state.type.length || state.type.includes(w.type)) &&
    (!state.customer.length || state.customer.includes(w.customer)) &&
    (skip === "status" || !state.status.length || state.status.includes(bucketOf(w))) &&
    state.quick.every((k) => k === skip || QUICK.find((x) => x.key === k)!.test(w));
  const filtered = scoped.filter((w) => passes(w));
  const rows =
    state.sort === "due" ? [...filtered].sort((a, b) => Number(b.dueLate) - Number(a.dueLate) || dueKey(a.due) - dueKey(b.due))
    : state.sort === "days" ? [...filtered].sort((a, b) => b.days - a.days)
    : filtered;
  const groups = useMemo(() => groupRows(rows, state.group), [rows, state.group]);
  const grouped = state.group !== "none";
  const walkAt = walk === null ? null : Math.min(walk, groups.length - 1);
  const shownGroups = walkAt !== null && grouped ? [groups[walkAt]] : groups;

  // Counts for the status strip (option C): every other filter applies, the status one does not.
  const counts = useMemo(() => {
    const c = Object.fromEntries(BUCKETS.map((b) => [b.key, 0])) as Record<Bucket, number>;
    for (const w of scoped) if (passes(w, "status")) c[bucketOf(w)]++;
    return c;
  }, [scoped, state, text]); // eslint-disable-line react-hooks/exhaustive-deps
  const quickCounts = useMemo(
    () => Object.fromEntries(QUICK.map((f) => [f.key, scoped.filter((w) => passes(w, f.key) && f.test(w)).length])) as Record<QuickKey, number>,
    [scoped, state, text], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const peek = sel ? [...ranked, ...delivered].find((w) => w.wo === sel) : undefined;
  const open = (id: string) => nav(woPath(id));
  const anyFilter = !!text || state.eng.length + state.type.length + state.customer.length + state.status.length + state.quick.length > 0;
  const customers = [...new Set(scoped.map((w) => w.customer))].sort();
  const engOptions = [...ENGINEERS.map((p) => ({ key: p.initials, label: p.name })), { key: "", label: "Unassigned" }];
  const canDrag = state.sort === "priority" && state.scope !== "delivered";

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
  const updateView = () => {
    const before = custom;
    persist(custom.map((x) => (x.key === view.key ? { ...x, state } : x)));
    toast.show(`Updated “${view.label}”`, () => persist(before));
  };
  const deleteView = (v: ViewDef) => {
    const before = custom;
    persist(custom.filter((x) => x.key !== v.key));
    if (v.key === viewKey) goView(home);
    toast.show(`Deleted “${v.label}”`, () => persist(before));
  };

  const ctl: Ctl = {
    register: !!register, views, viewKey, view, goView, state, set, dirty,
    reset: () => { setState(view.state); setQ(""); },
    startSave: () => setSaving(true), updateView, deleteView,
    q, setQ,
    engOptions, typeOptions: WO_TYPES.map((t) => ({ key: t, label: t })), customerOptions: customers.map((c) => ({ key: c, label: c })),
    counts, quickCounts, total: scoped.filter((w) => passes(w, "status")).length,
    anyFilter, clearFilters: () => { setQ(""); set({ eng: [], type: [], customer: [], status: [], quick: [] }); },
    toggleQuick: (k) => set({ quick: toggle<QuickKey>(state.quick, k) }),
    setGroup: (group) => { set({ group }); setWalk(null); setCollapsed(new Set()); },
    canWalk: grouped && walk === null, startWalk: () => { setWalk(0); setCollapsed(new Set()); },
  };

  const groupMeta = (g: Group) => {
    if (g.kind === "engineer") return <EngineerLoad g={g} />;
    if (g.kind === "status" && (g.key === "qc" || g.key === "customer") && g.rows.length) {
      const longest = Math.max(...g.rows.map((w) => w.days));
      return <span className={cx("text-small", longest > 14 ? "font-bold text-danger" : "text-muted")}>longest wait {longest} d</span>;
    }
    return null;
  };

  return (
    <div className="flex min-w-0 flex-1">
      <main className="min-w-0 flex-1 overflow-auto">
        <PageHeader
          title={register ? "Work orders" : "Schedule"}
          meta={plural(rows.length, "job")}
          actions={
            <>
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
          {bar === "menu" ? <BarMenu ctl={ctl} /> : bar === "smart" ? <BarSmart ctl={ctl} /> : <BarTabs ctl={ctl} />}
        </PageHeader>

        <div className="px-6 pb-6 pt-3">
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
          <ScheduleTable
            groups={shownGroups}
            look="grid"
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
          {rows.length === 0 && (
            <div className="px-3 py-6 text-center text-muted">{anyFilter ? "No jobs match these filters." : state.scope === "mine" ? "Nothing in your queue." : "No jobs in this view."}</div>
          )}
          <div className="mt-2 flex-none text-small text-muted">
            {canDrag
              ? "Drag ⋮⋮ to reorder; the app renumbers 1–N. Click a row to peek, double-click to open. Click a group header to fold it."
              : "Click a row to peek, double-click to open."}
          </div>
        </div>
      </main>

      {peek && <WOPeek w={peek} onClose={() => setSel(null)} onOpen={() => open(peek.wo)} />}

      <SaveViewDialog
        open={saving}
        onClose={() => setSaving(false)}
        onSave={saveView}
        onUpdate={view.custom && !view.shared && dirty ? () => { updateView(); setSaving(false); } : undefined}
        from={view.label}
        state={state}
        search={q.trim()}
        suggested={dirty ? `${view.label} (mine)` : ""}
      />
    </div>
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

function SaveViewDialog({ open, onClose, onSave, onUpdate, from, state, search, suggested }: {
  open: boolean;
  onClose: () => void;
  onSave: (label: string, shared: boolean) => void;
  /** Only for your own saved view: overwrite it instead of making a new one. */
  onUpdate?: () => void;
  from: string;
  state: ViewState;
  search: string;
  suggested: string;
}) {
  const [label, setLabel] = useState("");
  const [shared, setShared] = useState(false);
  const [mode, setMode] = useState<"new" | "update">("new");
  useEffect(() => { if (open) { setLabel(suggested); setShared(false); setMode(onUpdate ? "update" : "new"); } }, [open, suggested]); // eslint-disable-line react-hooks/exhaustive-deps
  const updating = mode === "update" && !!onUpdate;
  const ok = updating || !!label.trim();
  const submit = () => { if (!ok) return; if (updating) onUpdate!(); else onSave(label.trim(), shared); };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Save as a view"
      subtitle={<span className="text-small text-muted">A view is these settings with a name. Pick it later and they come back in one click. The jobs themselves are not copied.</span>}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!ok} onClick={submit}>{updating ? `Update “${from}”` : "Save view"}</Button>
        </>
      }
    >
      {/* Exactly what gets kept. */}
      <div className="rounded-card border border-line bg-mist px-3 py-2">
        <div className="label-caps pb-1">What this view keeps</div>
        <dl className="m-0 grid grid-cols-[72px_1fr] gap-x-3 gap-y-1 text-small">
          {settingsOf(state).map((r) => (
            <Fragment key={r.label}>
              <dt className="text-muted">{r.label}</dt>
              <dd className={cx("m-0", r.value === "None" ? "text-muted" : "text-ink")}>{r.value}</dd>
            </Fragment>
          ))}
        </dl>
        {search && <p className="m-0 mt-1.5 text-small text-muted">The search “{search}” is not kept. It comes from the search bar at the top.</p>}
      </div>
      {onUpdate && (
        <div className="flex flex-col gap-1.5 text-body">
          <label className="flex items-center gap-2"><input type="radio" checked={mode === "update"} onChange={() => setMode("update")} /> Update “{from}” with these settings</label>
          <label className="flex items-center gap-2"><input type="radio" checked={mode === "new"} onChange={() => setMode("new")} /> Save as a new view</label>
        </div>
      )}
      {!updating && (
        <>
          <Field label="Name" required>
            <TextInput autoFocus value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} placeholder="e.g. Sam's NMP jobs" />
          </Field>
          <Switch on={shared} onChange={setShared} label={<span className="text-ink">Share with the team <span className="text-muted">· otherwise only you see it</span></span>} />
        </>
      )}
    </Dialog>
  );
}
