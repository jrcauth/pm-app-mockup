import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Avatar, MenuItem, Popover, cx } from "@/ui";
import { NAV, type NavKey } from "./personas";
import { usePersona } from "./mockup";
import { useActions } from "./actions";
import { CommandPalette } from "./CommandPalette";
import { TodoButton } from "@/features/todos/TodoButton";

// App shell, decided 2026-12-02 (D169, option C "brand bar"): a slim Urban-green bar for global things
// (wordmark, search, create, you) and a white row underneath for the menu. No left rail.

function NavTabs() {
  const p = usePersona();
  const path = useLocation().pathname;
  const onWO = path.startsWith("/wo/");
  // The WO page lights the list you came from: Schedule if the menu has it, otherwise WO Log.
  const woOwner: NavKey = p.nav.includes("schedule") ? "schedule" : "wos";
  const isOn = (k: NavKey) => (k === "home" ? path === "/" : path.startsWith(NAV[k].path)) || (onWO && k === woOwner);
  return (
    <nav className="no-scrollbar flex min-w-0 flex-auto overflow-x-auto">
      {p.nav.map((k) => (
        <NavLink
          key={k}
          to={NAV[k].path}
          className={cx(
            "flex h-[var(--tabbar-h)] flex-none items-center gap-1.5 whitespace-nowrap border-b-2 px-[11px] text-body no-underline hover:bg-canvas hover:text-brand hover:no-underline",
            isOn(k) ? "border-brand font-bold text-brand" : "border-transparent font-medium text-slate",
          )}
        >
          {NAV[k].label}
          {k === "approvals" && (
            <span className="h-[18px] min-w-[18px] rounded-full bg-brand px-[5px] text-center text-label leading-[18px] tracking-normal text-white">5</span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function UserMenu() {
  const p = usePersona();
  const nav = useNavigate();
  return (
    <Popover
      align="right"
      trigger={(toggle) => (
        <button onClick={toggle} aria-label="Your account" className="flex-none rounded-full ring-2 ring-white/70">
          <Avatar initials={p.initials} size={30} title={`${p.name} · ${p.role}`} />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex flex-col border-b border-line px-3 pb-2 pt-1.5">
            <b className="text-ink">{p.name}</b>
            <span className="text-small text-muted">{p.role}</span>
          </div>
          <MenuItem onClick={() => { close(); nav("/time"); }}>My time</MenuItem>
          <MenuItem onClick={() => { close(); nav("/sign-in"); }}>Sign out</MenuItem>
        </>
      )}
    </Popover>
  );
}

function TopBar({ onSearch }: { onSearch: () => void }) {
  const p = usePersona();
  const nav = useNavigate();
  const loc = useLocation();
  const { openNewWO } = useActions();
  return (
    <header className="flex flex-none flex-col">
      <div className="flex h-[var(--brandbar-h)] items-center gap-4 bg-brand px-5">
        <div className="flex flex-none items-baseline gap-1.5">
          <span className="text-section tracking-[.06em] text-white">URBAN</span>
          <span className="text-small font-semibold text-white/80">PM</span>
        </div>
        <div className="flex-1" />
        <button
          onClick={onSearch}
          className="flex h-control w-[340px] min-w-[160px] flex-shrink items-center gap-2 rounded-input bg-white/15 px-2.5 text-left text-white/80 hover:bg-white/25"
        >
          <Search size={15} strokeWidth={1.75} className="flex-none" />
          <span className="ellipsis flex-1">Search WO#, customer, site</span>
          <span className="flex-none rounded-[4px] border border-white/30 px-1 text-label font-normal tracking-normal">⌘K</span>
        </button>
        <TodoButton />
        <button
          onClick={() => nav(`/time?${new URLSearchParams({ ...(loc.pathname === "/time" ? Object.fromEntries(new URLSearchParams(loc.search)) : {}), add: "1" })}`)}
          className="inline-flex h-control flex-none items-center rounded-full border-[1.5px] border-white/70 px-3.5 font-semibold text-white hover:bg-white/10"
        >
          + Log time
        </button>
        {p.canNewWO && (
          <button
            onClick={openNewWO}
            className="inline-flex h-control flex-none items-center rounded-full bg-white px-3.5 font-semibold text-brand hover:bg-brand-tint"
          >
            + New WO
          </button>
        )}
        <UserMenu />
      </div>
      <div className="flex border-b border-line bg-surface px-3">
        <NavTabs />
      </div>
    </header>
  );
}

export function AppShell() {
  // ?search=open in a link shows the palette (for screenshots and sharing).
  const [searchOpen, setSearchOpen] = useState(() => new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("search") === "open");
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TopBar onSearch={() => setSearchOpen(true)} />
      <div className="flex min-h-0 flex-1">
        <Outlet />
      </div>
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

/** Scrolling main area for pages without a side panel. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cx("min-w-0 flex-1 overflow-auto", className)}>{children}</main>;
}
