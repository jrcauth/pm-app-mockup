// Menus per role (README "App shell", D109). A menu rule, not a database lock.
export type NavKey = "home" | "schedule" | "wos" | "time" | "approvals" | "dash" | "admin";
export type PersonaKey = "engineer" | "manager" | "leadership" | "billing" | "admin" | "timeonly";

export interface Persona {
  key: PersonaKey;
  label: string;
  name: string;
  first: string;
  initials: string;
  role: string;
  nav: NavKey[];
  canNewWO: boolean;
}

export const PERSONAS: Record<PersonaKey, Persona> = {
  engineer: { key: "engineer", label: "Engineer", name: "Maya Kim", first: "Maya", initials: "MK", role: "Engineer", nav: ["home", "schedule", "wos", "time", "dash"], canNewWO: true },
  manager: { key: "manager", label: "Manager", name: "Vince Romero", first: "Vince", initials: "VR", role: "Manager", nav: ["home", "schedule", "wos", "time", "approvals", "dash"], canNewWO: true },
  leadership: { key: "leadership", label: "Leadership", name: "Helen Lowe", first: "Helen", initials: "HL", role: "Leadership", nav: ["home", "schedule", "wos", "time", "approvals", "dash"], canNewWO: true },
  billing: { key: "billing", label: "Billing", name: "Kara Bell", first: "Kara", initials: "KB", role: "Billing", nav: ["home", "schedule", "wos", "time", "dash"], canNewWO: true },
  admin: { key: "admin", label: "Super user", name: "Jon Mercer", first: "Jon", initials: "JM", role: "Super user", nav: ["home", "schedule", "wos", "time", "approvals", "dash", "admin"], canNewWO: true },
  timeonly: { key: "timeonly", label: "Time-only", name: "Joe Ortiz", first: "Joe", initials: "JO", role: "Operations · time only", nav: ["home", "time"], canNewWO: false },
};

export const NAV: Record<NavKey, { label: string; path: string }> = {
  home: { label: "Home", path: "/" },
  schedule: { label: "Schedule", path: "/schedule" },
  wos: { label: "WO Log", path: "/work-orders" },
  time: { label: "My time", path: "/time" },
  approvals: { label: "Approvals", path: "/approvals" },
  dash: { label: "Dashboards", path: "/dashboards" },
  admin: { label: "Admin", path: "/admin" },
};
