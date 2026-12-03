import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Avatar, Button, cx } from "@/ui";
import { NAV, type NavKey } from "./personas";
import { usePersona } from "./mockup";
import { useActions } from "./actions";

// One 56 px white top bar holds everything global. No left rail (README "App shell").
function TopBar() {
  const p = usePersona();
  const loc = useLocation();
  const nav = useNavigate();
  const { openNewWO } = useActions();
  const onWO = loc.pathname.startsWith("/wo/");
  // The WO page lights the list you came from: Schedule if you have it, otherwise Work orders.
  const woOwner: NavKey = p.nav.includes("schedule") ? "schedule" : "wos";
  return (
    <header className="flex h-topbar flex-none items-center gap-4 border-b border-line bg-surface px-5">
      <div className="flex flex-none items-baseline gap-1.5">
        <span className="text-section tracking-[.06em] text-ink">URBAN</span>
        <span className="text-small font-semibold text-brand">PM</span>
      </div>
      <nav className="no-scrollbar flex min-w-0 flex-auto self-stretch overflow-x-auto">
        {p.nav.map((k) => (
          <NavLink
            key={k}
            to={NAV[k].path}
            end={k === "home"}
            className={({ isActive }) => {
              const on = isActive || (onWO && k === woOwner);
              return cx(
                "flex flex-none items-center gap-1.5 whitespace-nowrap border-b-2 px-[11px] text-body no-underline hover:bg-canvas hover:text-brand hover:no-underline",
                on ? "border-brand font-bold text-brand" : "border-transparent font-medium text-slate",
              );
            }}
          >
            {NAV[k].label}
            {k === "approvals" && (
              <span className="h-[18px] min-w-[18px] rounded-full bg-brand px-[5px] text-center text-label leading-[18px] tracking-normal text-white">5</span>
            )}
          </NavLink>
        ))}
      </nav>
      <button
        title="Search WO#, customer, site"
        className="flex h-control flex-none items-center gap-1.5 rounded-input border border-line bg-canvas px-2 text-muted hover:bg-mist"
      >
        <Search size={15} strokeWidth={1.75} />
        <span className="rounded-[4px] border border-line px-1 text-label font-normal tracking-normal">⌘K</span>
      </button>
      <Button variant="secondary" onClick={() => nav("/time")}>+ Log time</Button>
      {p.canNewWO && <Button variant="primary" onClick={openNewWO}>+ New WO</Button>}
      <Avatar initials={p.initials} size={30} title={`${p.name} · ${p.role}`} />
    </header>
  );
}

export function AppShell() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}

/** Scrolling main area for pages without a side panel. */
export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={cx("min-w-0 flex-1 overflow-auto", className)}>{children}</main>;
}
