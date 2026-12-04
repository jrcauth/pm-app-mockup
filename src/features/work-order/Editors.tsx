// Editing controls shared by the Schedule list, the preview panel and the WO page (D178–D181, N72–N76).
// Edit in place: click the value, change it, Enter or click away saves, Esc cancels. Every save shows a toast
// with Undo. There is no Edit mode and no Save button.
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Lock } from "lucide-react";
import type { WorkOrder } from "@/mock/data";
import { usePersona } from "@/app/mockup";
import { Avatar, cx, useToast } from "@/ui";
import { ENGINEERS, PEOPLE_QC, personName } from "./data";
import { FloatingMenu, MenuDivider, MenuGroup, MenuOption } from "./FloatingMenu";
import { fieldDef, fromISO, HOLD_REASONS, isLocked, isPast, setField, toISO, type FieldKey } from "./fields";
import { patchWO, useWorkOrders } from "./store";

// ---------- Who can do what (D178, D181) ----------
export function useCan() {
  const p = usePersona();
  const eng = p.key === "engineer" || p.key === "manager" || p.key === "admin";
  return {
    /** Engineering fields, status-adjacent quick edits (engineer, QC, due, hold). */
    fields: eng,
    priority: p.key === "manager" || p.key === "admin",
    billingComment: eng || p.key === "billing",
    invoices: p.key === "billing" || p.key === "admin",
    close: p.key === "billing" || p.key === "admin",
  };
}

const inputCls = "h-7 w-full rounded-input border border-line-strong bg-surface px-2 text-body text-ink focus:border-[1.5px] focus:border-brand focus:shadow-[0_0_0_3px_var(--success-bg)] focus:outline-none";

/**
 * One field, edited in place. `readOnly` gives a reason on hover (closed WO, set by the app, type locked).
 * Empty + `needed` shows the wheat "Add · needed by …" prompt.
 */
export function InlineField({ w, k, value, readOnly, lock = true, needed, display }: {
  w: WorkOrder;
  k: FieldKey;
  value: string;
  readOnly?: string | false;
  /** Show the lock icon: for a rule (closed WO, type set), not for a role that simply cannot edit. */
  lock?: boolean;
  needed?: string;
  display?: ReactNode;
}) {
  const f = fieldDef(k);
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { if (editing) { setDraft(f.kind === "date" ? toISO(value) : value); setPicked(value ? value.split(", ") : []); } }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (v: string) => {
    setEditing(false);
    if (v === value) return;
    const undo = setField(w, k, v);
    toast.show(`${f.label} on ${w.wo}: ${v || "cleared"}`, undo);
  };

  if (readOnly || f.kind === "auto") {
    return (
      <span className={cx("inline-flex items-center gap-1.5", value ? "text-ink" : "text-muted")} title={readOnly || f.note}>
        {display ?? (value || "—")}
        {readOnly && lock && <Lock size={11} className="flex-none text-muted" />}
      </span>
    );
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        title={f.note ?? "Click to edit"}
        className={cx(
          "-mx-1 min-w-[40px] rounded-[4px] px-1 text-left hover:bg-mist hover:shadow-[inset_0_0_0_1px_var(--border-strong)]",
          !value && needed ? "italic text-[color:var(--holder-customer-fg)]" : value ? "text-ink" : "text-muted",
        )}
      >
        {value ? (display ?? value) : needed ? `Add · needed by ${needed}` : "Add"}
      </button>
    );
  }

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setEditing(false);
    if (e.key === "Enter" && f.kind !== "longtext") save(f.kind === "date" ? fromISO(draft) : draft.trim());
  };
  if (f.kind === "pick") {
    return (
      <select autoFocus value={draft} onChange={(e) => save(e.target.value)} onBlur={() => setEditing(false)} onKeyDown={keys} className={inputCls}>
        {f.options!.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  if (f.kind === "multi") {
    // Checkboxes (D48); N/A clears the others.
    const toggle = (o: string) => setPicked(o === "N/A" ? ["N/A"] : picked.includes(o) ? picked.filter((x) => x !== o) : [...picked.filter((x) => x !== "N/A"), o]);
    return (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1" onKeyDown={keys}>
        {f.options!.map((o) => (
          <label key={o} className="flex items-center gap-1 text-body text-ink">
            <input type="checkbox" checked={picked.includes(o)} onChange={() => toggle(o)} /> {o}
          </label>
        ))}
        <button onClick={() => save(f.options!.filter((o) => picked.includes(o)).join(", "))} className="text-small font-semibold text-brand">Done</button>
      </span>
    );
  }
  if (f.kind === "longtext") {
    return (
      <textarea
        autoFocus
        rows={3}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => save(draft.trim())}
        onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(draft.trim()); }}
        className={cx(inputCls, "h-auto py-1.5 leading-normal")}
      />
    );
  }
  return (
    <input
      autoFocus
      type={f.kind === "date" ? "date" : f.kind === "number" ? "number" : "text"}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => save(f.kind === "date" ? fromISO(draft) : draft.trim())}
      onKeyDown={keys}
      className={cx(inputCls, f.kind !== "text" && "max-w-[160px]")}
    />
  );
}

// ---------- Engineer / QC ----------
export function PersonMenu({ w, role, trigger }: { w: WorkOrder; role: "eng" | "qc"; trigger: (toggle: (e: MouseEvent) => void) => ReactNode }) {
  const toast = useToast();
  const all = useWorkOrders();
  const people = role === "eng" ? ENGINEERS : [...PEOPLE_QC, ...ENGINEERS.filter((p) => p.initials !== w.eng)];
  const current = role === "eng" ? w.eng : w.qc;
  const label = role === "eng" ? "engineer" : "QC reviewer";
  const pick = (initials: string) => {
    const undo = patchWO(w.wo, role === "eng" ? { eng: initials } : { qc: initials });
    toast.show(initials ? `${personName(initials)} is now ${label} on ${w.wo}` : `Removed the ${label} on ${w.wo}`, undo);
  };
  return (
    <FloatingMenu width={250} trigger={trigger}>
      {(close) => (
        <>
          <MenuGroup>{role === "eng" ? "Assigned engineer" : "QC reviewer"}</MenuGroup>
          {people.map((p) => {
            const jobs = all.filter((x) => (role === "eng" ? x.eng : x.qc) === p.initials && x.status !== "Delivered").length;
            return (
              <MenuOption key={p.initials} checked={p.initials === current} right={`${jobs} job${jobs === 1 ? "" : "s"}`} onClick={() => { close(); if (p.initials !== current) pick(p.initials); }}>
                {p.name}
              </MenuOption>
            );
          })}
          {role === "qc" && current && <><MenuDivider /><MenuOption onClick={() => { close(); pick(""); }}>No reviewer yet</MenuOption></>}
        </>
      )}
    </FloatingMenu>
  );
}

/** Avatar that opens the person menu, or a dashed "+" when nobody is set. */
export function PersonCell({ w, role, size = 20, disabled }: { w: WorkOrder; role: "eng" | "qc"; size?: number; disabled?: boolean }) {
  const who = role === "eng" ? w.eng : w.qc;
  const face = who ? (
    role === "qc" ? (
      <span title={`QC · ${personName(who)}`} style={{ background: "var(--holder-none-fg)", width: size, height: size, lineHeight: `${size}px` }}
        className="inline-block flex-none rounded-full text-center text-[10px] font-bold text-white">{who}</span>
    ) : <Avatar initials={who} size={size} title={personName(who)} />
  ) : <Avatar size={size} />;
  if (disabled) return face;
  return <PersonMenu w={w} role={role} trigger={(t) => <button type="button" onClick={(e) => { e.stopPropagation(); t(e); }} className="flex rounded-full" aria-label={`Change ${role === "eng" ? "engineer" : "QC reviewer"} on ${w.wo}`}>{face}</button>} />;
}

// ---------- Client due date ----------
export function DueMenu({ w, trigger }: { w: WorkOrder; trigger: (toggle: (e: MouseEvent) => void) => ReactNode }) {
  const toast = useToast();
  const save = (iso: string, close: () => void) => {
    close();
    const due = iso ? fromISO(iso) : "—";
    if (due === w.due) return;
    const undo = patchWO(w.wo, { due, dueLate: iso ? isPast(due) : false });
    toast.show(`Client due on ${w.wo}: ${due}`, undo);
  };
  return (
    <FloatingMenu width={230} align="right" trigger={trigger}>
      {(close) => (
        <div className="flex flex-col gap-2 px-3 py-2">
          <span className="label-caps">Client due date</span>
          <input type="date" autoFocus defaultValue={toISO(w.due)} onKeyDown={(e) => { if (e.key === "Enter") save((e.target as HTMLInputElement).value, close); }}
            onChange={(e) => { if (e.target.value.length === 10) save(e.target.value, close); }} className={inputCls} />
          <span className="text-small text-muted">On time counts against the latest date (D182). The change log keeps earlier ones.</span>
        </div>
      )}
    </FloatingMenu>
  );
}

// ---------- Hold ----------
export function HoldMenu({ w, trigger }: { w: WorkOrder; trigger: (toggle: (e: MouseEvent) => void) => ReactNode }) {
  const toast = useToast();
  const held = w.flag === "hold";
  return (
    <FloatingMenu width={240} trigger={trigger}>
      {(close) => held ? (
        <MenuOption onClick={() => { close(); const undo = patchWO(w.wo, { flag: "" }); toast.show(`Took ${w.wo} off hold`, undo); }}>Take off hold</MenuOption>
      ) : (
        <>
          <MenuGroup>Put on hold · why?</MenuGroup>
          {HOLD_REASONS.map((r) => (
            <MenuOption key={r} onClick={() => { close(); setField(w, "holdReason", r); const undo = patchWO(w.wo, { flag: "hold" }); toast.show(`Put ${w.wo} on hold · ${r}`, undo); }}>{r}</MenuOption>
          ))}
        </>
      )}
    </FloatingMenu>
  );
}

/** Engineer, QC, client due, priority, hours, days in status: editable where the rules allow. Header of the peek and the WO page. */
export function WOFacts({ w, cols = 6 }: { w: WorkOrder & { priority?: string }; cols?: 3 | 6 }) {
  const can = useCan();
  const ro = !can.fields || isLocked(w);
  const pair = (k: string, v: ReactNode, tone?: "danger") => (
    <div key={k} className="flex flex-col gap-px">
      <span className="text-[10px] font-bold uppercase tracking-[.08em] text-muted">{k}</span>
      <span className={cx("font-semibold", tone === "danger" ? "text-danger" : "text-ink")}>{v}</span>
    </div>
  );
  const editBtn = "-mx-1 rounded-[4px] px-1 text-left hover:bg-mist hover:shadow-[inset_0_0_0_1px_var(--border-strong)]";
  const person = (role: "eng" | "qc") => {
    const who = role === "eng" ? w.eng : w.qc;
    const text = who ? personName(who) : role === "eng" ? "Unassigned" : "—";
    return ro ? text : <PersonMenu w={w} role={role} trigger={(t) => <button onClick={t} className={editBtn}>{text}</button>} />;
  };
  return (
    <div className={cx("grid gap-3", cols === 3 ? "grid-cols-3" : "grid-flow-col auto-cols-max gap-x-[22px]")}>
      {pair("Engineer", person("eng"))}
      {pair("QC", person("qc"))}
      {pair("Client due", ro ? w.due : <DueMenu w={w} trigger={(t) => <button onClick={t} className={editBtn}>{w.due}</button>} />, w.dueLate ? "danger" : undefined)}
      {pair("Priority", <span title="Managers set the order by dragging on the Schedule (D181)">#{w.priority ?? "—"}</span>)}
      {pair("Hours", `${w.hours} h`)}
      {pair("In status", `${w.days} d`, w.days > 14 ? "danger" : undefined)}
    </div>
  );
}
