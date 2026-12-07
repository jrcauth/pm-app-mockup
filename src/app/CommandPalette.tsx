import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CornerDownLeft, Search } from "lucide-react";
import { CUSTOMERS, WORK_ORDERS, customerSite } from "@/mock/data";
import { StatusPill, TypeTag, cx, useToast, type Holder } from "@/ui";
import { NAV } from "./personas";
import { usePersona } from "./mockup";
import { useActions } from "./actions";
import { addTodo } from "@/features/todos/store";
import { dueLabel, parseQuickAdd } from "@/features/todos/dates";

// ⌘K / Ctrl+K search: WO#, customer, site, plus pages and the two create actions (README "App shell").
interface Hit {
  group: "Work orders" | "Customers" | "Go to" | "Create";
  key: string;
  label: string;
  sub?: string;
  type?: string;
  status?: { name: string; holder: Holder };
  run: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const nav = useNavigate();
  const persona = usePersona();
  const { openNewWO } = useActions();
  const toast = useToast();
  // On a WO page, a to-do added from here is linked to that job.
  const hereWo = decodeURIComponent(useLocation().pathname.match(/^\/wo\/([^/]+)/)?.[1] ?? "") || undefined;

  useEffect(() => { if (open) { setQ(""); setI(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase();
    const go = (path: string) => () => { nav(path); onClose(); };
    const wos: Hit[] = WORK_ORDERS
      .filter((w) => !s || `${w.wo} ${w.customer} ${w.site}`.toLowerCase().includes(s))
      .slice(0, s ? 8 : 5)
      .map((w) => ({ group: "Work orders", key: w.wo, label: w.wo, sub: customerSite(w), type: w.type, status: { name: w.status, holder: w.holder }, run: go(`/wo/${encodeURIComponent(w.wo)}`) }));
    const customers: Hit[] = s
      ? CUSTOMERS.filter((c) => c.name.toLowerCase().includes(s)).slice(0, 4).map((c) => ({
          group: "Customers", key: c.name, label: c.name, sub: `${c.wos} WOs · ${c.sites} sites · all their work orders`,
          run: go(`/work-orders?view=all&q=${encodeURIComponent(c.name)}`),
        }))
      : [];
    const pages: Hit[] = persona.nav
      .filter((k) => !s || NAV[k].label.toLowerCase().includes(s))
      .map((k) => ({ group: "Go to", key: k, label: NAV[k].label, run: go(NAV[k].path) }));
    const create: Hit[] = [
      { group: "Create" as const, key: "log", label: "Log time", sub: "Add a work order to this week's timesheet", run: go("/time?add=1") },
      ...(persona.canNewWO ? [{ group: "Create" as const, key: "new", label: "New work order", run: () => { onClose(); openNewWO(); } }] : []),
    ].filter((h) => !s || h.label.toLowerCase().includes(s));
    // Anything typed can be saved as a private to-do ("call the customer fri").
    const p = parseQuickAdd(q);
    const wo = p.wo ?? hereWo;
    const todo: Hit[] = p.text && s.length > 3 ? [{
      group: "Create", key: "todo", label: "Add to-do", sub: `“${p.text}”${wo ? ` · ${wo}` : ""}${p.due !== undefined ? ` · due ${dueLabel(p.due)}` : ""} · only you see it`,
      run: () => { const undo = addTodo({ owner: persona.initials, text: p.text, wo, due: p.due }); toast.show("To-do added", undo); onClose(); },
    }] : [];
    return [...wos, ...customers, ...pages, ...create, ...todo];
  }, [q, persona, nav, onClose, openNewWO, hereWo, toast]);

  if (!open) return null;
  const pick = hits[Math.min(i, hits.length - 1)];
  let lastGroup = "";
  return (
    <div onClick={onClose} className="fixed inset-0 z-40 flex justify-center bg-[color:var(--scrim)] pt-[12vh]">
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[70vh] w-[600px] max-w-[92vw] flex-col self-start overflow-hidden rounded-card bg-surface shadow-dialog">
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={16} strokeWidth={1.75} className="text-muted" />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setI(0); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") { e.preventDefault(); setI((n) => Math.min(n + 1, hits.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setI((n) => Math.max(n - 1, 0)); }
              if (e.key === "Enter" && pick) pick.run();
            }}
            placeholder="Search WO#, customer or site"
            className="h-12 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
          />
          <kbd className="rounded-[4px] border border-line px-1.5 text-label font-normal tracking-normal text-muted">Esc</kbd>
        </div>
        <div className="overflow-auto py-1.5">
          {hits.length === 0 && <div className="px-4 py-6 text-center text-muted">Nothing matches “{q}”.</div>}
          {hits.map((h, n) => {
            const header = h.group !== lastGroup ? h.group : "";
            lastGroup = h.group;
            return (
              <div key={h.group + h.key}>
                {header && <div className="label-caps px-4 pb-1 pt-2.5">{header}</div>}
                <button
                  onMouseEnter={() => setI(n)}
                  onClick={h.run}
                  className={cx("flex w-full items-center gap-2.5 px-4 py-2 text-left", n === i ? "bg-mist" : "")}
                >
                  {h.type && <TypeTag type={h.type} />}
                  <b className="flex-none text-ink">{h.label}</b>
                  {h.sub && <span className="ellipsis min-w-0 flex-1 text-muted">{h.sub}</span>}
                  {!h.sub && <span className="flex-1" />}
                  {h.status && <StatusPill status={h.status.name} holder={h.status.holder} />}
                  {n === i && <CornerDownLeft size={14} strokeWidth={1.75} className="flex-none text-muted" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex gap-4 border-t border-line bg-canvas px-4 py-2 text-label font-normal tracking-normal text-muted">
          <span>↑↓ to move</span><span>Enter to open</span><span>Ctrl K or ⌘K from anywhere</span>
        </div>
      </div>
    </div>
  );
}
