// The Schedule's search-and-filter bar, three ways (Jack, 2026-12-04: "the top tabs are literally just filters and
// groupings that you save; make that clearer", and one search, not a search bar plus a "Filter rows" box).
//   A  Tabs + panel: the views stay as tabs, labelled VIEWS, and the active tab opens onto the panel of settings it saved.
//   B  View menu: one "View: Morning call ▾" picker that explains what a view is; a "Find in this list" box.
//   C  Smart bar: one box for every filter (type "maya", "nmp", "qc"); status strip with counts above it.
import { Fragment, useMemo, useRef, useState, type ReactNode } from "react";
import { Bookmark, ChevronDown, ListFilter, Search, X } from "lucide-react";
import { Button, FilterChip, Popover, cx, holderTone } from "@/ui";
import { MenuDivider, MenuGroup, MenuOption } from "@/features/work-order/FloatingMenu";
import { BUCKETS, QUICK, describe, sortWords, type Bucket, type GroupKey, type QuickKey, type ViewDef, type ViewState } from "./model";

type Opt = { key: string; label: string };
export interface Ctl {
  register: boolean;
  views: ViewDef[];
  viewKey: string;
  view: ViewDef;
  goView: (k: string) => void;
  state: ViewState;
  set: (p: Partial<ViewState>) => void;
  dirty: boolean;
  reset: () => void;
  startSave: () => void;
  updateView: () => void;
  deleteView: (v: ViewDef) => void;
  q: string;
  setQ: (s: string) => void;
  engOptions: Opt[];
  typeOptions: Opt[];
  customerOptions: Opt[];
  counts: Record<Bucket, number>;
  quickCounts: Record<QuickKey, number>;
  total: number;
  anyFilter: boolean;
  clearFilters: () => void;
  toggleQuick: (k: QuickKey) => void;
  setGroup: (g: GroupKey) => void;
}

const GROUPS: { key: GroupKey; label: string }[] = [
  { key: "none", label: "No grouping" }, { key: "engineer", label: "Engineer" }, { key: "status", label: "Status" },
  { key: "customer", label: "Customer" }, { key: "type", label: "WO type" }, { key: "stage", label: "Stage" },
];
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const bucketOpts = (ctl: Ctl) => BUCKETS.filter((b) => b.key !== "done" || ctl.register).map((b) => ({ key: b.key, label: b.label }));
const custom = (ctl: Ctl) => ctl.views.find((v) => v.key === ctl.viewKey)?.custom;

// ====================================================================================================
// Shared pieces
// ====================================================================================================

/** A dropdown of tick boxes. Long lists (customers) get a type-to-find box at the top. */
function MultiFilter({ label, options, value, onChange }: { label: string; options: Opt[]; value: string[]; onChange: (v: string[]) => void }) {
  const [find, setFind] = useState("");
  const names = value.map((k) => options.find((o) => o.key === k)?.label ?? k);
  const shown = options.filter((o) => !find || o.label.toLowerCase().includes(find.toLowerCase()));
  return (
    <Popover trigger={(t) => <FilterChip active={value.length > 0} onClick={t}>{value.length ? `${label}: ${names.length > 2 ? `${names.length} picked` : names.join(", ")}` : label} ▾</FilterChip>}>
      {() => (
        <>
          {options.length > 7 && (
            <div className="px-2 pb-1 pt-1">
              <input autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder={`Find a ${label.toLowerCase()}…`}
                className="h-7 w-full rounded-input border border-line-strong px-2 text-small focus:border-brand focus:outline-none" />
            </div>
          )}
          <div className="max-h-[280px] overflow-auto">
            {shown.map((o) => (
              <MenuOption key={o.key || "none"} checked={value.includes(o.key)} onClick={() => onChange(toggle(value, o.key))}>{o.label}</MenuOption>
            ))}
          </div>
          {value.length > 0 && <><MenuDivider /><MenuOption onClick={() => onChange([])}>Clear</MenuOption></>}
        </>
      )}
    </Popover>
  );
}

/** Engineer, Type, Customer, Status dropdowns, then the flag filters (overdue, due soon, stuck …) as chips. */
function Filters({ ctl, withSearchChip }: { ctl: Ctl; withSearchChip?: boolean }) {
  const { state, set } = ctl;
  return (
    <>
      {withSearchChip && ctl.q && (
        <FilterChip active onClick={() => ctl.setQ("")}><Search size={12} className="mr-1" />“{ctl.q}” ✕</FilterChip>
      )}
      <MultiFilter label="Engineer" options={ctl.engOptions} value={state.eng} onChange={(eng) => set({ eng })} />
      <MultiFilter label="Type" options={ctl.typeOptions} value={state.type} onChange={(type) => set({ type })} />
      <MultiFilter label="Customer" options={ctl.customerOptions} value={state.customer} onChange={(customer) => set({ customer })} />
      <MultiFilter label="Status" options={bucketOpts(ctl)} value={state.status} onChange={(status) => set({ status: status as Bucket[] })} />
      {state.quick.map((k) => (
        <FilterChip key={k} active onClick={() => ctl.toggleQuick(k)}>{QUICK.find((x) => x.key === k)!.label} ✕</FilterChip>
      ))}
      <Popover trigger={(t) => <FilterChip dashed onClick={t}>+ More</FilterChip>}>
        {(close) => (
          <>
            {QUICK.map((f) => (
              <MenuOption key={f.key} checked={state.quick.includes(f.key)} right={String(ctl.quickCounts[f.key])} onClick={() => { ctl.toggleQuick(f.key); close(); }}>{f.label}</MenuOption>
            ))}
          </>
        )}
      </Popover>
      {ctl.anyFilter && <button onClick={ctl.clearFilters} className="text-small font-semibold text-brand hover:text-brand-dark">Clear filters</button>}
    </>
  );
}

function GroupSort({ ctl }: { ctl: Ctl }) {
  const { state } = ctl;
  return (
    <>
      <Popover align="right" trigger={(t) => <FilterChip active={state.group !== "none"} onClick={t}>Group: {GROUPS.find((g) => g.key === state.group)!.label} ▾</FilterChip>}>
        {(close) => (
          <>
            {GROUPS.map((g) => (
              <MenuOption key={g.key} checked={state.group === g.key} onClick={() => { ctl.setGroup(g.key); close(); }}>{g.label}</MenuOption>
            ))}
          </>
        )}
      </Popover>
      {/* Sorting is done by clicking a column heading; this chip only shows when a heading sort is on. */}
      {state.sort !== "priority" && (
        <FilterChip active onClick={() => ctl.set({ sort: "priority" })}>{sortWords(state.sort).replace(/^./, (c) => c.toUpperCase())} ✕</FilterChip>
      )}
    </>
  );
}

/**
 * Option A's filter row: only the filters that are on, each with ✕. Filters are set from the ▾ on a column
 * heading, like Excel, so there is no row of filter buttons to choose from up here.
 */
function ActiveFilters({ ctl }: { ctl: Ctl }) {
  const { state, set } = ctl;
  const name = (opts: Opt[], k: string) => opts.find((o) => o.key === k)?.label ?? k;
  const chips: { label: string; remove: () => void }[] = [
    ...(ctl.q ? [{ label: `Search “${ctl.q}”`, remove: () => ctl.setQ("") }] : []),
    ...(state.eng.length ? [{ label: `Engineer: ${state.eng.map((k) => name(ctl.engOptions, k)).join(", ")}`, remove: () => set({ eng: [] }) }] : []),
    ...(state.type.length ? [{ label: `Type: ${state.type.join(", ")}`, remove: () => set({ type: [] }) }] : []),
    ...(state.customer.length ? [{ label: `Customer: ${state.customer.length > 2 ? `${state.customer.length} picked` : state.customer.join(", ")}`, remove: () => set({ customer: [] }) }] : []),
    ...(state.status.length ? [{ label: `Status: ${state.status.map((b) => BUCKETS.find((x) => x.key === b)!.label).join(", ")}`, remove: () => set({ status: [] }) }] : []),
    ...state.quick.map((k) => ({ label: QUICK.find((x) => x.key === k)!.label, remove: () => ctl.toggleQuick(k) })),
  ];
  if (!chips.length) {
    return <span className="text-small text-muted">Click a column heading to sort it. Hover a heading and click its ▾ to filter.</span>;
  }
  return (
    <>
      {chips.map((c) => <FilterChip key={c.label} active onClick={c.remove}>{c.label} ✕</FilterChip>)}
      {chips.length > 1 && <button onClick={ctl.clearFilters} className="text-small font-semibold text-brand hover:text-brand-dark">Clear all</button>}
    </>
  );
}

/** Shown once the settings differ from what the view saved. */
function Changed({ ctl, label = "Changed" }: { ctl: Ctl; label?: string }) {
  if (!ctl.dirty && !ctl.q) return null;
  return (
    <span className="flex flex-none items-center gap-2.5 text-small">
      <span className="flex items-center gap-1.5 text-muted"><i className="h-1.5 w-1.5 rounded-full bg-signal" />{label}</span>
      {custom(ctl) && ctl.dirty && <button onClick={ctl.updateView} className="font-semibold text-brand hover:text-brand-dark">Update “{ctl.view.label}”</button>}
      {ctl.dirty && <button onClick={ctl.startSave} className="font-semibold text-brand hover:text-brand-dark">Save as new view</button>}
      <button onClick={ctl.reset} className="font-semibold text-muted hover:text-ink">Reset</button>
    </span>
  );
}

/** The list of views with what each one shows, in words. Used by B and C. */
function ViewMenu({ ctl, trigger }: { ctl: Ctl; trigger: (t: () => void) => ReactNode }) {
  const builtIn = ctl.views.filter((v) => !v.custom);
  const shared = ctl.views.filter((v) => v.custom && v.shared);
  const mine = ctl.views.filter((v) => v.custom && !v.shared);
  const item = (v: ViewDef, close: () => void) => {
    const on = v.key === ctl.viewKey;
    return (
      <div key={v.key} className={cx("group flex items-start gap-2 px-3 py-1.5 hover:bg-mist", on && "bg-brand-tint")}>
        <button className="flex min-w-0 flex-1 flex-col text-left" onClick={() => { ctl.goView(v.key); close(); }}>
          <span className={cx("text-body", on ? "font-bold text-brand" : "font-semibold text-ink")}>{v.label}</span>
          <span className="text-small text-muted">{describe(v.state)}</span>
        </button>
        {v.custom && (
          <button aria-label={`Delete ${v.label}`} onClick={() => ctl.deleteView(v)} className="mt-0.5 rounded-full p-0.5 text-muted opacity-0 hover:text-danger group-hover:opacity-100">
            <X size={13} />
          </button>
        )}
      </div>
    );
  };
  return (
    <Popover trigger={trigger}>
      {(close) => (
        <div className="w-[360px]">
          <p className="m-0 border-b border-line px-3 pb-2 pt-1.5 text-small text-muted">
            A view is a saved set of filters, grouping, sort and columns. Pick one to load it. Change anything and you can save it as your own.
          </p>
          <MenuGroup>Standard</MenuGroup>
          {builtIn.map((v) => item(v, close))}
          {shared.length > 0 && <><MenuGroup>Shared with the team</MenuGroup>{shared.map((v) => item(v, close))}</>}
          {mine.length > 0 && <><MenuGroup>Only me</MenuGroup>{mine.map((v) => item(v, close))}</>}
          <MenuDivider />
          <button onClick={() => { ctl.startSave(); close(); }} className="w-full px-3 py-1.5 text-left text-body font-semibold text-brand hover:bg-mist">
            + Save what's on screen as a view…
          </button>
        </div>
      )}
    </Popover>
  );
}

// ====================================================================================================
// A · Tabs + panel (2026-12-04, round 2: "Saved views" label; Save sits with the filters; a change shows as an
// unsaved tab next to the one you started from; the Save box lists exactly what is kept)
// ====================================================================================================
const tabCls = (on: boolean, draft?: boolean) =>
  cx(
    "relative flex flex-none items-center rounded-t-input border border-b-0",
    on ? "z-[1] -mb-px bg-mist pb-px" : "border-transparent",
    on && (draft ? "border-dashed border-line-strong" : "border-line"),
  );

export function BarTabs({ ctl }: { ctl: Ctl }) {
  const edited = ctl.dirty;
  return (
    <div>
      <div role="tablist" className="no-scrollbar flex items-end gap-0.5 overflow-x-auto">
        <span className="label-caps mr-2 flex flex-none items-center gap-1.5 pb-2" title="Each saved view is a set of filters, grouping, sort and columns">
          <Bookmark size={12} strokeWidth={2.25} />Saved views
        </span>
        {ctl.views.map((v) => {
          const source = v.key === ctl.viewKey;
          const on = source && !edited;
          return (
            <Fragment key={v.key}>
              <span className={tabCls(on)}>
                <button
                  role="tab"
                  aria-selected={on}
                  title={source && edited ? `Back to ${v.label} as saved` : v.hint}
                  onClick={() => (source ? ctl.reset() : ctl.goView(v.key))}
                  className={cx("whitespace-nowrap px-3 py-1.5 text-body", on ? "font-bold text-brand" : "font-medium text-slate hover:text-brand")}
                >
                  {v.label}
                  {v.custom && <span className="ml-1.5 text-label font-semibold text-muted">{v.shared ? "shared" : "mine"}</span>}
                </button>
                {v.custom && on && (
                  <button aria-label={`Delete ${v.label}`} onClick={() => ctl.deleteView(v)} className="-ml-2 mr-1 rounded-full p-0.5 text-muted hover:bg-surface hover:text-danger">
                    <X size={13} strokeWidth={2} />
                  </button>
                )}
              </span>
              {/* Changing anything opens an unsaved tab next to the view it came from: keep it, or close it to go back. */}
              {source && edited && (
                <span role="tab" aria-selected className={tabCls(true, true)} title="Your changes. Not saved yet.">
                  <span className="whitespace-nowrap py-1.5 pl-3 text-body font-bold italic text-brand">{v.label} (edited)</span>
                  <button onClick={ctl.startSave} className="ml-2 rounded-[4px] px-1.5 py-0.5 text-small font-semibold text-brand hover:bg-surface">Save</button>
                  <button aria-label="Discard changes" title={`Discard changes, back to ${v.label}`} onClick={ctl.reset} className="mr-1.5 rounded-full p-0.5 text-muted hover:bg-surface hover:text-ink">
                    <X size={13} strokeWidth={2} />
                  </button>
                </span>
              )}
            </Fragment>
          );
        })}
      </div>
      {/* The panel belongs to the active tab: what it shows, in words, and the settings themselves. */}
      <div className={cx("flex flex-col gap-2 rounded-b-card rounded-tr-card border bg-mist px-3 py-2.5", edited ? "border-dashed border-line-strong" : "border-line")}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small">
          <span className="text-muted">{edited ? "Showing" : "This view shows"}</span>
          <span className="font-semibold text-ink">{describe(ctl.state)}{ctl.q && ` · matching “${ctl.q}”`}</span>
        </div>
        <div className="flex min-h-[26px] flex-wrap items-center gap-2">
          <ActiveFilters ctl={ctl} />
          <span className="flex-1" />
          <GroupSort ctl={ctl} />
          <span className="mx-0.5 h-5 w-px bg-line-strong" />
          <Button size="sm" variant={edited ? "primary" : "secondary"} disabled={!edited} icon={<Bookmark size={13} />} onClick={ctl.startSave}
            title={edited ? "Save these filters, grouping, sort and columns as a view" : "Change a filter, the grouping, sort or columns, then save it as a view"}>
            Save as view
          </Button>
        </div>
      </div>
    </div>
  );
}

// ====================================================================================================
// B · View menu + find box
// ====================================================================================================
export function BarMenu({ ctl }: { ctl: Ctl }) {
  return (
    <div className="flex flex-col gap-2 border-b border-line pb-3">
      <div className="flex flex-wrap items-center gap-3">
        <ViewMenu
          ctl={ctl}
          trigger={(t) => (
            <button onClick={t} className="flex h-8 items-center gap-2 rounded-input border border-line-strong bg-surface pl-2.5 pr-2 hover:bg-mist">
              <Bookmark size={14} className="text-brand" />
              <span className="text-small text-muted">View</span>
              <b className="text-ink">{ctl.view.label}</b>
              {(ctl.dirty || ctl.q) && <span className="text-small italic text-muted">· changed</span>}
              <ChevronDown size={14} className="text-muted" />
            </button>
          )}
        />
        <span className="min-w-0 truncate text-small text-muted">{describe(ctl.state)}</span>
        <span className="flex-1" />
        <Changed ctl={ctl} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className={cx("flex h-[26px] w-[260px] items-center gap-1.5 rounded-full border bg-surface px-2.5", ctl.q ? "border-brand" : "border-line-strong", "focus-within:border-brand")}>
          <ListFilter size={13} className="flex-none text-muted" />
          <input value={ctl.q} onChange={(e) => ctl.setQ(e.target.value)} placeholder="Find in this list…" title="WO#, customer or site"
            className="min-w-0 flex-1 bg-transparent text-small text-ink placeholder:text-muted focus:outline-none" />
          {ctl.q && <button aria-label="Clear" onClick={() => ctl.setQ("")} className="text-muted hover:text-ink"><X size={12} /></button>}
        </label>
        <Filters ctl={ctl} />
        <span className="flex-1" />
        <GroupSort ctl={ctl} />
      </div>
    </div>
  );
}

// ====================================================================================================
// C · Smart bar + status strip
// ====================================================================================================
type Suggestion = { kind: string; label: string; apply: () => void };

export function BarSmart({ ctl }: { ctl: Ctl }) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-line pb-3">
      <StatusStrip ctl={ctl} />
      <div className="flex flex-wrap items-center gap-2">
        <SmartBox ctl={ctl} />
        <GroupSort ctl={ctl} />
        {(ctl.dirty || ctl.q) && (
          <Button size="sm" variant="secondary" icon={<Bookmark size={13} />} onClick={custom(ctl) ? ctl.updateView : ctl.startSave}>
            {custom(ctl) ? "Update view" : "Save view"}
          </Button>
        )}
      </div>
      {(ctl.dirty || ctl.q) && (
        <div className="flex items-center gap-2 text-small text-muted">
          <span>Started from <b className="text-ink">{ctl.view.label}</b> and changed it.</span>
          <button onClick={ctl.reset} className="font-semibold text-brand hover:text-brand-dark">Back to {ctl.view.label}</button>
          {custom(ctl) && <button onClick={ctl.startSave} className="font-semibold text-brand hover:text-brand-dark">Save as new view</button>}
        </div>
      )}
    </div>
  );
}

/** Every status group with its count; click one to show only it (click again for all). Overdue / due soon / stuck sit apart. */
function StatusStrip({ ctl }: { ctl: Ctl }) {
  const { state, set } = ctl;
  const only = state.status.length === 1 ? state.status[0] : null;
  const buckets = BUCKETS.filter((b) => (b.key !== "done" || ctl.register) && (ctl.counts[b.key] > 0 || state.status.includes(b.key)));
  const seg = (on: boolean) => cx("flex items-center gap-1.5 whitespace-nowrap px-3 py-[5px] text-small", on ? "bg-brand font-semibold text-white" : "bg-surface text-body hover:bg-mist");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex overflow-hidden rounded-full border border-line-strong">
        <button onClick={() => set({ status: [] })} className={seg(!state.status.length)}>
          All <span className={cx("num", state.status.length ? "text-muted" : "text-white/80")}>{ctl.total}</span>
        </button>
        {buckets.map((b) => {
          const on = only === b.key || (state.status.length > 1 && state.status.includes(b.key));
          const t = holderTone(b.holder);
          return (
            <button key={b.key} title={b.hint} onClick={() => set({ status: only === b.key ? [] : [b.key] })} className={cx(seg(on), "border-l border-line-strong")}>
              {!on && <i className="h-2 w-2 rounded-full" style={{ background: t.dot ?? t.fg }} />}
              {b.label} <span className={cx("num", on ? "text-white/80" : "text-muted")}>{ctl.counts[b.key]}</span>
            </button>
          );
        })}
      </div>
      <span className="h-5 w-px bg-line-strong" />
      {(["overdue", "due14", "stuck"] as QuickKey[]).map((k) => {
        const on = state.quick.includes(k);
        const n = ctl.quickCounts[k];
        return (
          <button key={k} onClick={() => ctl.toggleQuick(k)}
            className={cx("flex h-[26px] items-center gap-1.5 rounded-full border px-2.5 text-small font-semibold",
              on ? "border-danger bg-danger-bg text-danger" : "border-line-strong bg-surface text-slate hover:bg-mist")}>
            {k === "overdue" ? "Overdue" : k === "due14" ? "Due soon" : "Stuck"}
            <span className={cx("num", n && k === "overdue" ? "text-danger" : "text-muted")}>{n}</span>
          </button>
        );
      })}
    </div>
  );
}

/** One box for every filter. Type a name, customer, type, status or WO#; pick from the list; each pick becomes a token. */
function SmartBox({ ctl }: { ctl: Ctl }) {
  const { state, set } = ctl;
  const [text, setText] = useState("");
  const [focus, setFocus] = useState(false);
  const [hi, setHi] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const tokens: { label: ReactNode; remove: () => void }[] = [
    ...state.eng.map((k) => ({ label: <><span className="text-muted">Engineer</span> {ctl.engOptions.find((o) => o.key === k)?.label}</>, remove: () => set({ eng: state.eng.filter((x) => x !== k) }) })),
    ...state.type.map((k) => ({ label: <><span className="text-muted">Type</span> {k}</>, remove: () => set({ type: state.type.filter((x) => x !== k) }) })),
    ...state.customer.map((k) => ({ label: <><span className="text-muted">Customer</span> {k}</>, remove: () => set({ customer: state.customer.filter((x) => x !== k) }) })),
    ...state.status.map((k) => ({ label: <><span className="text-muted">Status</span> {BUCKETS.find((b) => b.key === k)!.label}</>, remove: () => set({ status: state.status.filter((x) => x !== k) }) })),
    ...state.quick.map((k) => ({ label: QUICK.find((x) => x.key === k)!.label, remove: () => ctl.toggleQuick(k) })),
    ...(ctl.q ? [{ label: <><span className="text-muted">Text</span> “{ctl.q}”</>, remove: () => ctl.setQ("") }] : []),
  ];

  const sugg = useMemo<Suggestion[]>(() => {
    const t = text.trim().toLowerCase();
    const has = (s: string) => !t || s.toLowerCase().includes(t);
    const done = () => { setText(""); setHi(0); input.current?.focus(); };
    const out: Suggestion[] = [
      ...ctl.engOptions.filter((o) => has(o.label) && !state.eng.includes(o.key)).map((o) => ({ kind: "Engineer", label: o.label, apply: () => { set({ eng: [...state.eng, o.key] }); done(); } })),
      ...bucketOpts(ctl).filter((o) => has(o.label) && !state.status.includes(o.key as Bucket)).map((o) => ({ kind: "Status", label: o.label, apply: () => { set({ status: [...state.status, o.key as Bucket] }); done(); } })),
      ...ctl.typeOptions.filter((o) => has(o.label) && !state.type.includes(o.key)).map((o) => ({ kind: "Type", label: o.label, apply: () => { set({ type: [...state.type, o.key] }); done(); } })),
      ...ctl.customerOptions.filter((o) => has(o.label) && !state.customer.includes(o.key)).map((o) => ({ kind: "Customer", label: o.label, apply: () => { set({ customer: [...state.customer, o.key] }); done(); } })),
      ...QUICK.filter((f) => has(f.label) && !state.quick.includes(f.key)).map((f) => ({ kind: "Flag", label: f.label, apply: () => { ctl.toggleQuick(f.key); done(); } })),
    ];
    // With nothing typed, show a short taste of each kind; once typing, show the matches.
    const list = t ? out.slice(0, 8) : ["Engineer", "Status", "Type", "Flag"].flatMap((k) => out.filter((s) => s.kind === k).slice(0, 3));
    if (t) list.push({ kind: "Text", label: `“${text.trim()}” in WO#, customer or site`, apply: () => { ctl.setQ(text.trim()); done(); } });
    return list;
  }, [text, state, ctl]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative min-w-[420px] flex-1">
      <div className={cx("flex min-h-[32px] flex-wrap items-center gap-1.5 rounded-input border bg-surface py-[3px] pl-1 pr-2", focus ? "border-brand shadow-[0_0_0_3px_var(--success-bg)]" : "border-line-strong")}>
        <ViewMenu
          ctl={ctl}
          trigger={(t) => (
            <button onClick={t} className="flex h-6 flex-none items-center gap-1.5 rounded-[4px] border-r border-line pl-1.5 pr-2 text-small hover:bg-mist">
              <Bookmark size={13} className="text-brand" />
              <b className="text-ink">{ctl.view.label}</b>
              <ChevronDown size={13} className="text-muted" />
            </button>
          )}
        />
        {tokens.map((tk, i) => (
          <span key={i} className="flex h-6 items-center gap-1 rounded-[4px] border border-brand bg-brand-tint pl-2 pr-1 text-small font-semibold text-brand">
            {tk.label}
            <button aria-label="Remove" onClick={tk.remove} className="rounded-full p-0.5 hover:bg-surface"><X size={11} /></button>
          </span>
        ))}
        <span className="flex min-w-[220px] flex-1 items-center gap-1.5">
          <Search size={14} className="flex-none text-muted" />
          <input
            ref={input}
            value={text}
            onChange={(e) => { setText(e.target.value); setHi(0); }}
            onFocus={() => setFocus(true)}
            onBlur={() => setTimeout(() => setFocus(false), 120)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, sugg.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
              if (e.key === "Enter" && sugg[hi]) sugg[hi].apply();
              if (e.key === "Backspace" && !text && tokens.length) tokens[tokens.length - 1].remove();
              if (e.key === "Escape") input.current?.blur();
            }}
            placeholder={tokens.length ? "Add a filter…" : "Filter: type an engineer, customer, type, status or WO#"}
            className="h-6 min-w-0 flex-1 bg-transparent text-body text-ink placeholder:text-muted focus:outline-none"
          />
        </span>
        {tokens.length > 0 && <button onClick={ctl.clearFilters} className="flex-none text-small font-semibold text-muted hover:text-ink">Clear</button>}
      </div>
      {focus && sugg.length > 0 && (
        <div className="absolute left-0 top-full z-10 mt-1 w-[420px] rounded-card border border-line bg-surface py-1 shadow-popover">
          {!text && <div className="px-3 pb-1 pt-1 text-small text-muted">Type to narrow down, or pick one:</div>}
          {sugg.map((s, i) => (
            <button key={`${s.kind}-${s.label}`} onMouseDown={(e) => e.preventDefault()} onClick={s.apply} onMouseEnter={() => setHi(i)}
              className={cx("flex w-full items-center gap-3 px-3 py-1.5 text-left", i === hi && "bg-mist")}>
              <span className="w-[68px] flex-none text-label font-semibold uppercase tracking-[.06em] text-muted">{s.kind}</span>
              <span className="text-ink">{s.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
