import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Search } from "lucide-react";
import { Avatar, Button, MenuItem, Popover, cx } from "@/ui";
import { NAV, type NavKey, type Persona } from "./personas";
import { usePersona, useShell } from "./mockup";
import { useActions } from "./actions";
import { CommandPalette } from "./CommandPalette";

// ---------- Shared pieces ----------

/** Where each menu item points. Under shell B, Work orders is the one list and opens on the role's main view. */
function navPath(k: NavKey, p: Persona, merged: boolean) {
  if (merged && k === "wos") {
    if (p.key === "billing") return "/work-orders?view=billing";
    if (p.key === "leadership") return "/work-orders?view=all";
    return "/work-orders?view=call";
  }
  return NAV[k].path;
}

function NavTabs({ tall = true }: { tall?: boolean }) {
  const p = usePersona();
  const shell = useShell();
  const loc = useLocation();
  const merged = shell === "B";
  const path = loc.pathname;
  const onWO = path.startsWith("/wo/");
  // The WO page lights the list you came from: Schedule if the menu has it, otherwise Work orders.
  const woOwner: NavKey = p.nav.includes("schedule") ? "schedule" : "wos";
  const isOn = (k: NavKey) =>
    (k === "home" ? path === "/" : path.startsWith(NAV[k].path)) ||
    (onWO && k === woOwner) ||
    (merged && k === "wos" && path.startsWith("/schedule"));
  return (
    <nav className={cx("no-scrollbar flex min-w-0 flex-auto overflow-x-auto", tall && "self-stretch")}>
      {p.nav.map((k) => {
        const on = isOn(k);
        return (
          <NavLink
            key={k}
            to={navPath(k, p, merged)}
            className={cx(
              "flex flex-none items-center gap-1.5 whitespace-nowrap border-b-2 px-[11px] text-body no-underline hover:bg-canvas hover:text-brand hover:no-underline",
              !tall && "h-10",
              on ? "border-brand font-bold text-brand" : "border-transparent font-medium text-slate",
            )}
          >
            {NAV[k].label}
            {k === "approvals" && (
              <span className="h-[18px] min-w-[18px] rounded-full bg-brand px-[5px] text-center text-label leading-[18px] tracking-normal text-white">5</span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

function Wordmark({ onBrand }: { onBrand?: boolean }) {
  return (
    <div className="flex flex-none items-baseline gap-1.5">
      <span className={cx("text-section tracking-[.06em]", onBrand ? "text-white" : "text-ink")}>URBAN</span>
      <span className={cx("text-small font-semibold", onBrand ? "text-white/80" : "text-brand")}>PM</span>
    </div>
  );
}

function UserMenu({ ring }: { ring?: boolean }) {
  const p = usePersona();
  const nav = useNavigate();
  return (
    <Popover
      align="right"
      trigger={(toggle) => (
        <button onClick={toggle} aria-label="Your account" className={cx("flex-none rounded-full", ring && "ring-2 ring-white/70")}>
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

/** Compact ⌘K button (A). */
function SearchButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      title="Search WO#, customer, site"
      className="flex h-control flex-none items-center gap-1.5 rounded-input border border-line bg-canvas px-2 text-muted hover:bg-mist"
    >
      <Search size={15} strokeWidth={1.75} />
      <span className="rounded-[4px] border border-line px-1 text-label font-normal tracking-normal">⌘K</span>
    </button>
  );
}

/** Search field that looks like an input (B, C). Opens the palette. */
function SearchField({ onOpen, onBrand, width = 300 }: { onOpen: () => void; onBrand?: boolean; width?: number }) {
  return (
    <button
      onClick={onOpen}
      style={{ width }}
      className={cx(
        "flex h-control min-w-[160px] flex-shrink items-center gap-2 rounded-input px-2.5 text-left",
        onBrand ? "bg-white/15 text-white/80 hover:bg-white/25" : "border border-line-strong bg-surface text-muted hover:border-brand",
      )}
    >
      <Search size={15} strokeWidth={1.75} className="flex-none" />
      <span className="ellipsis flex-1">Search WO#, customer, site</span>
      <span className={cx("flex-none rounded-[4px] border px-1 text-label font-normal tracking-normal", onBrand ? "border-white/30" : "border-line")}>⌘K</span>
    </button>
  );
}

// ---------- The three top bars ----------

/** A · As handed off: one 56 px white bar. */
function TopBarA({ onSearch }: { onSearch: () => void }) {
  const p = usePersona();
  const nav = useNavigate();
  const { openNewWO } = useActions();
  return (
    <header className="flex h-topbar flex-none items-center gap-4 border-b border-line bg-surface px-5">
      <Wordmark />
      <NavTabs />
      <SearchButton onOpen={onSearch} />
      <Button variant="secondary" onClick={() => nav("/time")}>+ Log time</Button>
      {p.canNewWO && <Button variant="primary" onClick={openNewWO}>+ New WO</Button>}
      <UserMenu />
    </header>
  );
}

/** B · Fewer tabs, search first: 48 px bar, merged Work orders tab, real search field, one + New menu. */
function TopBarB({ onSearch }: { onSearch: () => void }) {
  const p = usePersona();
  const nav = useNavigate();
  const { openNewWO } = useActions();
  return (
    <header className="flex h-12 flex-none items-center gap-4 border-b border-line bg-surface px-5">
      <Wordmark />
      <NavTabs />
      <SearchField onOpen={onSearch} />
      {p.canNewWO ? (
        <Popover
          align="right"
          trigger={(toggle) => (
            <Button variant="primary" onClick={toggle}>+ New <ChevronDown size={14} strokeWidth={2} /></Button>
          )}
        >
          {(close) => (
            <>
              <MenuItem onClick={() => { close(); openNewWO(); }}>
                <span className="flex flex-col"><b>Work order</b><span className="text-small text-muted">Issues the next E-number</span></span>
              </MenuItem>
              <MenuItem onClick={() => { close(); nav("/time"); }}>
                <span className="flex flex-col"><b>Time entry</b><span className="text-small text-muted">Opens this week's timesheet</span></span>
              </MenuItem>
            </>
          )}
        </Popover>
      ) : (
        <Button variant="secondary" onClick={() => nav("/time")}>+ Log time</Button>
      )}
      <UserMenu />
    </header>
  );
}

/** C · Brand bar: slim green bar for global things, white tab row under it. */
function TopBarC({ onSearch }: { onSearch: () => void }) {
  const p = usePersona();
  const nav = useNavigate();
  const { openNewWO } = useActions();
  return (
    <header className="flex flex-none flex-col">
      <div className="flex h-11 items-center gap-4 bg-brand px-5">
        <Wordmark onBrand />
        <div className="flex-1" />
        <SearchField onOpen={onSearch} onBrand width={340} />
        <button
          onClick={() => nav("/time")}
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
        <UserMenu ring />
      </div>
      <div className="flex border-b border-line bg-surface px-3">
        <NavTabs tall={false} />
      </div>
    </header>
  );
}

// ---------- Shell ----------

export function AppShell() {
  const shell = useShell();
  // ?search=open in a link shows the palette (for screenshots and sharing).
  const [searchOpen, setSearchOpen] = useState(() => new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("search") === "open");
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const open = () => setSearchOpen(true);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {shell === "B" ? <TopBarB onSearch={open} /> : shell === "C" ? <TopBarC onSearch={open} /> : <TopBarA onSearch={open} />}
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
