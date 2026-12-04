import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { CUSTOMERS, WORK_ORDERS, type WorkOrder } from "@/mock/data";
import { Button, Field, FilterChip, TextInput, cx } from "@/ui";
import { PickerHeading, PickerSearch, PickerShell, TaskName, Token } from "./WoPicker";
import { GENERAL_CLASSES, GENERAL_TASKS, TRAINING_CATEGORIES, isCustomerTask, isTraining } from "./tasks";

// Add a General row (C3, C4, N63, D118), in the same box as Add work order. Step 1: the General task.
// Step 2: what the old tracker asked on every General entry: class (required), training category for training,
// and an optional customer and site. A customer with open work orders asks whether the time belongs on one.

export interface GeneralPick { task: string; sub: string; cls: string; customer?: string; site?: string }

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
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ(""); setI(0); setTask(null); setCls(defaultCls); setCat(""); setCustomer(""); setCq(""); setSite(""); setShowCustomer(false);
    setTimeout(() => input.current?.focus(), 0);
  }, [open, defaultCls]);

  const sections = useMemo(() => {
    const s = q.trim().toLowerCase();
    const key = ([t, u]: [string, string]) => `${t}·${u}`;
    if (s) {
      const hits = GENERAL_TASKS.filter(([t, u]) => `${t} ${u}`.toLowerCase().includes(s));
      return hits.length ? [{ title: `${hits.length} match${hits.length === 1 ? "" : "es"}`, items: hits }] : [];
    }
    const mine = new Set(recent.map(key));
    return [
      { title: "You use these", items: recent },
      { title: "All General tasks", items: GENERAL_TASKS.filter((x) => !mine.has(key(x))) },
    ].filter((x) => x.items.length);
  }, [q, recent]);
  const hits = sections.flatMap((s) => s.items);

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

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); choose(hits[i]); }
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
        <PickerSearch inputRef={input} value={q} onChange={(v) => { setQ(v); setI(0); }} onKeyDown={onKey} placeholder="Search General tasks" />
        <div className="flex flex-none items-center gap-2 border-b border-line bg-wheat px-4 py-2 text-small text-ink">
          <span className="flex-1">If a work order exists for the work, log the time on it. General is only for work with no work order.</span>
          <button type="button" onClick={() => onLogOnWO(null)} className="flex-none font-semibold text-brand hover:underline">Add work order instead</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto py-1.5">
          {!hits.length && <div className="px-4 py-6 text-center text-muted">No General task matches “{q}”.</div>}
          {sections.map((sec) => (
            <div key={sec.title}>
              <PickerHeading>{sec.title}</PickerHeading>
              {sec.items.map((t) => {
                n += 1;
                const k = n;
                return (
                  <button
                    key={t.join("·")}
                    type="button"
                    onMouseEnter={() => setI(k)}
                    onClick={() => choose(t)}
                    className={cx("flex w-full items-center px-4 py-1.5 text-left", k === i && "bg-mist")}
                  >
                    <TaskName task={t[0]} sub={t[1]} />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex flex-none border-t border-line bg-canvas px-4 py-2 text-small text-muted">
          <span className="ml-auto">↑↓ move · Enter picks the task · Esc close</span>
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
