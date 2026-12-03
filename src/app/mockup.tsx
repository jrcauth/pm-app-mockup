import { createContext, useContext, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { cx } from "@/ui";
import { PERSONAS, type Persona, type PersonaKey } from "./personas";

// ---------- Persona (who the mock-up is "viewing as") ----------
interface MockupState { persona: Persona; setPersona: (k: PersonaKey) => void }
const Ctx = createContext<MockupState>({ persona: PERSONAS.engineer, setPersona: () => {} });
export const useMockup = () => useContext(Ctx);
export const usePersona = () => useContext(Ctx).persona;

export function MockupProvider({ children }: { children: ReactNode }) {
  // ?as=manager in a link opens the mock-up as that role (handy for sharing a page as a given persona).
  const [key, setKey] = useState<PersonaKey>(() => {
    const as = new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("as") as PersonaKey | null;
    if (as && as in PERSONAS) { localStorage.setItem("persona", as); return as; }
    return (localStorage.getItem("persona") as PersonaKey) || "engineer";
  });
  const setPersona = (k: PersonaKey) => { localStorage.setItem("persona", k); setKey(k); };
  return <Ctx.Provider value={{ persona: PERSONAS[key] ?? PERSONAS.engineer, setPersona }}>{children}</Ctx.Provider>;
}

// ---------- Design options per page ----------
// Each page lists one or more designs. The first is the current pick. During page-by-page review we add
// B, C ... here, flip between them from the mock-up bar (?opt=B), then keep the winner.
export interface ScreenOption {
  id: string; // "A", "B", ...
  label: string; // short name shown in the bar
  note?: string; // one line on what's different
  Component: ComponentType;
}

interface OptionsBarState { options: ScreenOption[]; setOptions: (o: ScreenOption[]) => void }
const OptCtx = createContext<OptionsBarState>({ options: [], setOptions: () => {} });

export function OptionsProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ScreenOption[]>([]);
  return <OptCtx.Provider value={{ options, setOptions }}>{children}</OptCtx.Provider>;
}

export function OptionSwitch({ options }: { options: ScreenOption[] }) {
  const [params] = useSearchParams();
  const { setOptions } = useContext(OptCtx);
  useEffect(() => { setOptions(options); return () => setOptions([]); }, [options, setOptions]);
  const pick = options.find((o) => o.id === params.get("opt")) ?? options[0];
  return <pick.Component />;
}

// ---------- The black mock-up bar ----------
function Pill({ on, children, onClick, outline }: { on?: boolean; children: ReactNode; onClick: () => void; outline?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "flex-none whitespace-nowrap rounded-full px-2.5 py-[3px] font-semibold",
        outline && "border border-[#6A7080]",
        on ? "bg-signal text-ink" : "bg-transparent text-line hover:text-white",
      )}
    >
      {children}
    </button>
  );
}

export function MockupBar() {
  const { persona, setPersona } = useMockup();
  const { options } = useContext(OptCtx);
  const nav = useNavigate();
  const loc = useLocation();
  const [params, setParams] = useSearchParams();
  const mode = loc.pathname.startsWith("/sign-in") ? "signin" : loc.pathname.startsWith("/phone") ? "phone" : "app";
  const optId = params.get("opt") ?? options[0]?.id;
  const current = options.find((o) => o.id === optId);
  return (
    <div className="no-scrollbar flex h-[34px] flex-none items-center gap-1.5 overflow-x-auto whitespace-nowrap bg-ink px-3.5 text-small text-white">
      <span className="flex-none font-bold tracking-[.08em] text-signal">MOCK-UP</span>
      <span className="flex-none text-line-strong">Viewing as</span>
      {Object.values(PERSONAS).map((p) => (
        <Pill key={p.key} on={mode === "app" && p.key === persona.key} onClick={() => { setPersona(p.key); nav("/"); }}>{p.label}</Pill>
      ))}
      <span className="mx-1 h-4 w-px flex-none bg-slate" />
      <Pill outline on={mode === "signin"} onClick={() => nav("/sign-in")}>Sign-in screen</Pill>
      <Pill outline on={mode === "phone"} onClick={() => nav("/phone")}>Phone views</Pill>
      {options.length > 1 && (
        <>
          <span className="mx-1 h-4 w-px flex-none bg-slate" />
          <span className="flex-none text-line-strong">This page</span>
          {options.map((o) => (
            <Pill key={o.id} on={o.id === optId} onClick={() => { params.set("opt", o.id); setParams(params); }}>
              {o.id} · {o.label}
            </Pill>
          ))}
          {current?.note && <span className="flex-none text-line-strong">{current.note}</span>}
        </>
      )}
      <span className="ml-auto flex-none text-[#9B9B9B]">Sample data · Dec 2 2026</span>
      <a href={`${import.meta.env.BASE_URL}earlier.html`} className="flex-none text-line-strong hover:text-white">Earlier mock-ups ↗</a>
    </div>
  );
}
