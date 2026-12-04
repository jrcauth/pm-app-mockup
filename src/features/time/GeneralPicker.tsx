import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { CUSTOMERS, WORK_ORDERS, type WorkOrder } from "@/mock/data";
import { Button, Field, FilterChip, TextInput, cx } from "@/ui";
import { PickerHeading, PickerSearch, PickerShell, TaskName, Token } from "./WoPicker";
import { ChevronDown, ChevronRight } from "lucide-react";
import { GENERAL_CLASSES, GENERAL_TASKS, TRAINING_CATEGORIES, generalTree, isCustomerTask, isTraining } from "./tasks";

// Add a General row (C3, C4, N63, D118), in the same box as Add work order. Step 1: the General task.
// Step 2: what the old tracker asked on every General entry: class (required), training category for training,
// and an optional customer and site. A customer with open work orders asks whether the time belongs on one.

export interface GeneralPick { task: string; sub: string; cls: string; customer?: string; site?: string }

/** A line in step 1: a heading, a folded Task (click to open its sub-tasks), or a task to pick. */
type Row =
  | { kind: "head"; label: string }
  | { kind: "fold"; task: string; count: number; open: boolean }
  | { kind: "pick"; t: [string, string]; inner?: boolean };

export function GeneralPicker({ open, recent, defaultCls, classes = GENERAL_CLASSES, onPick, onLogOnWO, onClose }: {
  open: boolean;
  /** The person's usual General tasks, listed first. */
  recent: [string, string][];
  defaultCls: string;
  classes?: string[];
  onPick: (p: GeneralPick) => void;
  /** N63: the time belongs on a WO after all. */
  onLogOnWO: (w: WorkOrder | null) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const [task, setTask] = useState<[string, string] | null>(null);
  const [cls, setCls] = useState(defaultCls);
  const [cat, setCat] = useState("");
  const [customer, setCustomer] = useState("");
  const [cq, setCq] = useState("");
  const [site, setSite] = useState("");
  const [showCustomer, setShowCustomer] = useState(false);
  const [unfolded, setUnfolded] = useState<Set<string>>(new Set());
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ(""); setI(0); setTask(null); setCls(defaultCls); setCat(""); setCustomer(""); setCq(""); setSite(""); setShowCustomer(false); setUnfolded(new Set());
    setTimeout(() => input.current?.focus(), 0);
  }, [open, defaultCls]);

  // Step 1 rows. Searching gives a flat list; otherwise "You use these", then the headings with each Task folded.
  const tree = useMemo(generalTree, []);
  const rows = useMemo((): Row[] => {
    const s = q.trim().toLowerCase();
    if (s) {
      const hits = GENERAL_TASKS.filter(([t, u]) => `${t} ${u}`.toLowerCase().includes(s))
        .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
      return hits.length ? [{ kind: "head", label: `${hits.length} match${hits.length === 1 ? "" : "es"}` }, ...hits.map((t): Row => ({ kind: "pick", t }))] : [];
    }
    const out: Row[] = [];
    if (recent.length) out.push({ kind: "head", label: "You use these" }, ...recent.map((t): Row => ({ kind: "pick", t })));
    for (const { area, groups } of tree) {
      out.push({ kind: "head", label: area });
      for (const g of groups) {
        if (!g.subs.length) { out.push({ kind: "pick", t: [g.task, ""] }); continue; }
        const isOpen = unfolded.has(g.task);
        out.push({ kind: "fold", task: g.task, count: g.subs.length + (g.bare ? 1 : 0), open: isOpen });
        if (!isOpen) continue;
        if (g.bare) out.push({ kind: "pick", t: [g.task, ""], inner: true });
        out.push(...g.subs.map((u): Row => ({ kind: "pick", t: [g.task, u], inner: true })));
      }
    }
    return out;
  }, [q, recent, tree, unfolded]);
  const live = rows.filter((r) => r.kind !== "head");
  const fold = (task: string, to?: boolean) => setUnfolded((cur) => {
    const next = new Set(cur);
    if (to ?? !next.has(task)) next.add(task); else next.delete(task);
    return next;
  });
  const allTasks = tree.flatMap((a) => a.groups.filter((g) => g.subs.length).map((g) => g.task));
  const allOpen = allTasks.every((t) => unfolded.has(t));

  const openWOs = customer ? WORK_ORDERS.filter((w) => w.customer === customer && w.status !== "Delivered") : [];
  const sites = customer ? [...new Set(WORK_ORDERS.filter((w) => w.customer === customer).map((w) => w.site))] : [];
  const customers = CUSTOMERS.map((c) => c.name).filter((c) => !cq.trim() || c.toLowerCase().includes(cq.trim().toLowerCase()));

  if (!open) return null;

  const training = !!task && isTraining(task[0]);
  const ready = !!task && !!cls && (!training || !!cat);

  const choose = (t: [string, string] | undefined) => {
    if (!t) return;
    setTask(t);
    setShowCustomer(isCustomerTask(t[0]));
    setTimeout(() => form.current?.focus(), 0);
  };
  const back = () => { setTask(null); setCat(""); setTimeout(() => input.current?.focus(), 0); };
  const add = () => {
    if (!ready || !task) return;
    onPick({ task: task[0], sub: training ? cat : task[1], cls, customer: customer || undefined, site: site || undefined });
  };

  const act = (r: Row | undefined) => {
    if (r?.kind === "fold") fold(r.task);
    else if (r?.kind === "pick") choose(r.t);
  };
  // ↑↓ move · Enter picks, or opens a folded Task · → opens it · ← closes it (also from one of its sub-tasks).
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const r = live[i];
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, live.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); act(r); }
    else if (!q && e.key === "ArrowRight" && r?.kind === "fold") { e.preventDefault(); fold(r.task, true); }
    else if (!q && e.key === "ArrowLeft" && r) {
      const task = r.kind === "fold" ? r.task : r.kind === "pick" && r.inner ? r.t[0] : "";
      if (!task) return;
      e.preventDefault();
      fold(task, false);
      setI(live.findIndex((x) => x.kind === "fold" && x.task === task));
    }
  };
  const onFormKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const inInput = (e.target as HTMLElement).tagName === "INPUT";
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "Enter" && !inInput) { e.preventDefault(); add(); }
    else if (e.key === "Backspace" && !inInput) { e.preventDefault(); back(); }
  };

  // ---------- step 1: the General task ----------
  if (!task) {
    let n = -1;
    return (
      <PickerShell label="Add General time" onClose={onClose}>
        <PickerSearch inputRef={input} value={q} onChange={(v) => { setQ(v); setI(0); }} onKeyDown={onKey} placeholder="Search General tasks and sub-tasks" />
        <div className="flex flex-none items-center gap-2 border-b border-line bg-wheat px-4 py-2 text-small text-ink">
          <span className="flex-1">If a work order exists for the work, log the time on it. General is only for work with no work order.</span>
          <button type="button" onClick={() => onLogOnWO(null)} className="flex-none font-semibold text-brand hover:underline">Add work order instead</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto pb-1.5">
          {!rows.length && <div className="px-4 py-6 text-center text-muted">No General task matches “{q}”.</div>}
          {rows.map((r, at) => {
            if (r.kind === "head") return <PickerHeading key={`h-${r.label}`}>{r.label}</PickerHeading>;
            n += 1;
            const k = n;
            const hot = k === i;
            if (r.kind === "fold") {
              return (
                <button
                  key={`f-${r.task}`}
                  type="button"
                  aria-expanded={r.open}
                  onMouseEnter={() => setI(k)}
                  onClick={() => { setI(k); fold(r.task); input.current?.focus(); }}
                  className={cx("flex w-full items-center gap-1.5 px-4 py-1.5 text-left", hot && "bg-mist")}
                >
                  {r.open ? <ChevronDown size={15} className="flex-none text-muted" /> : <ChevronRight size={15} className="flex-none text-muted" />}
                  <span className={cx("text-ink", r.open && "font-semibold")}>{r.task}</span>
                  <span className="text-small text-muted">{r.count}</span>
                </button>
              );
            }
            const [t, u] = r.t;
            return (
              <button
                key={`p-${at}-${t}·${u}`}
                type="button"
                onMouseEnter={() => setI(k)}
                onClick={() => choose(r.t)}
                className={cx("flex w-full items-center py-1.5 pr-4 text-left", r.inner ? "pl-[54px]" : "pl-[37px]", hot && "bg-mist")}
              >
                {r.inner
                  ? <span className={cx("ellipsis", u ? "text-ink" : "text-muted")}>{u || `${t}, no sub-task`}</span>
                  : <TaskName task={t} sub={u} />}
                {hot && <span className="ml-auto flex-none pl-3 text-small text-muted">Enter to pick</span>}
              </button>
            );
          })}
        </div>
        <div className="flex flex-none items-center border-t border-line bg-canvas px-4 py-2 text-small text-muted">
          {!q && (
            <button type="button" onClick={() => { setUnfolded(allOpen ? new Set() : new Set(allTasks)); input.current?.focus(); }} className="font-semibold text-brand hover:underline">
              {allOpen ? "Fold all" : "Open all"}
            </button>
          )}
          <span className="ml-auto">↑↓ move · Enter picks or opens · → ← open and fold · Esc close</span>
        </div>
      </PickerShell>
    );
  }

  // ---------- step 2: class, training category, customer and site ----------
  return (
    <PickerShell label="Add General time" onClose={onClose}>
      <div className="flex h-12 flex-none items-center gap-2.5 border-b border-line px-4">
        <Token onRemove={back}><TaskName task={task[0]} sub={training ? "" : task[1]} /></Token>
        <span className="text-small text-muted">General</span>
      </div>
      <div ref={form} tabIndex={-1} onKeyDown={onFormKey} className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-3.5 focus:outline-none">
        {training && (
          <Field label="Training category" required>
            <div className="flex flex-wrap gap-1.5">
              {TRAINING_CATEGORIES.map((c) => <FilterChip key={c} active={cat === c} onClick={() => setCat(c)}>{c}</FilterChip>)}
            </div>
          </Field>
        )}
        <Field label="Class" required>
          <div className="flex flex-wrap gap-1.5">
            {classes.map((c) => <FilterChip key={c} active={cls === c} onClick={() => setCls(c)}>{c}</FilterChip>)}
          </div>
        </Field>

        {!showCustomer && !customer ? (
          <button type="button" onClick={() => setShowCustomer(true)} className="self-start text-small font-semibold text-brand hover:underline">
            + Customer or site (optional)
          </button>
        ) : (
          <Field label="Customer (optional)">
            {customer ? (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="flex items-center gap-1.5 rounded-full bg-selected py-1 pl-2.5 pr-1 text-ink">
                    <b>{customer}</b>
                    <button type="button" aria-label="Clear customer" onClick={() => { setCustomer(""); setSite(""); setCq(""); }} className="flex h-4 w-4 items-center justify-center rounded-full text-muted hover:bg-mist">
                      <X size={12} strokeWidth={2} />
                    </button>
                  </span>
                  <span className="mx-1 text-small text-muted">Site</span>
                  <FilterChip active={!site} onClick={() => setSite("")}>No site</FilterChip>
                  {sites.map((s) => <FilterChip key={s} active={site === s} onClick={() => setSite(s)}>{s}</FilterChip>)}
                </div>
                {openWOs.length > 0 && (
                  <div className="flex flex-col gap-2 rounded-card border border-[color:var(--wheat-border)] bg-wheat px-3 py-2.5">
                    <span className="text-ink">
                      {customer} has {openWOs.length} open work order{openWOs.length > 1 ? "s" : ""}. If this time is for one of them, log it there.
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {openWOs.slice(0, 5).map((w) => (
                        <Button key={w.wo} size="sm" variant="secondary" onClick={() => onLogOnWO(w)}>{w.wo} · {w.site}</Button>
                      ))}
                    </div>
                    <span className="text-small text-muted">Not for a work order? Keep it on General and add the row.</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <TextInput autoFocus value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Search customers" className="w-[320px]" />
                <div className="flex flex-wrap gap-1.5">
                  {customers.slice(0, 8).map((c) => <FilterChip key={c} onClick={() => { setCustomer(c); setCq(""); }}>{c}</FilterChip>)}
                  {!customers.length && <span className="text-small text-muted">No customer matches. The super user adds new customers (one list for WOs and General, N35).</span>}
                </div>
              </div>
            )}
          </Field>
        )}
        <span className="text-small text-muted">Each entry on a General row needs a note saying what it was for.</span>
      </div>
      <div className="flex flex-none items-center gap-3 border-t border-line bg-canvas px-4 py-2.5">
        <span className="text-small text-muted">Enter adds the row · Backspace back · Esc close</span>
        <Button variant="primary" className="ml-auto" disabled={!ready} onClick={add}>Add row</Button>
      </div>
    </PickerShell>
  );
}
