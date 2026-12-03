import { useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ScreenOption } from "@/app/mockup";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { Button, Checkbox, DataStamp, FilterChip, PageHeader, Tabs, useToast, type TabItem } from "@/ui";
import { ChartTile } from "./ChartTile";
import { ChartCatalog, type CatalogItem } from "./ChartCatalog";
import { AvgWeek, HeatByCustomer, HeatByPerson, HtByTask, HtPerWo, TimeSplit, TrainingGiven, TrainingReceived } from "./charts";

// Dashboards (README §8; N44–N48, D166). Modular: tiles come from one catalog.

type DashKey = "ht" | "flow" | "train" | "board" | "mine";
const DASHES: { key: DashKey; label: string; tag: string }[] = [
  { key: "ht", label: "Human Time", tag: "shared" },
  { key: "flow", label: "Flow + cycle time", tag: "shared" },
  { key: "train", label: "Training", tag: "shared" },
  { key: "board", label: "Board meeting", tag: "leadership" },
  { key: "mine", label: "My dashboard", tag: "personal" },
];
const isDash = (k: string | undefined): k is DashKey => DASHES.some((d) => d.key === k);

// Per-person tiles show only for these roles (D109).
const SEES_PEOPLE = ["manager", "leadership", "admin"];

interface StartTile {
  id: string;
  title: string;
  sub?: string;
  badge?: string;
  stamp: string;
  perPerson?: boolean;
  catalogName?: string;
  opensList?: boolean;
  body: (open: (wo: string) => void) => ReactNode;
}

const STARTING: StartTile[] = [
  { id: "c1", title: "Human Time per work order", sub: "Top 6 open WOs by approved hours", stamp: "Approved hours · Sep 3 – Dec 2", catalogName: "Human Time per work order", opensList: true, body: (o) => <HtPerWo onOpen={o} /> },
  { id: "c2", title: "Human Time by task category, per WO", stamp: "Approved hours · Sep 3 – Dec 2", opensList: true, body: (o) => <HtByTask onOpen={o} /> },
  { id: "c3", title: "Avg Human Time per study type, by customer", sub: "Delivered jobs · AMB split by monitors required", stamp: "Hours per job · blank = fewer than 3 jobs", body: () => <HeatByCustomer /> },
  { id: "c4", title: "Avg Human Time per study type, by employee", badge: "MANAGERS + LEADERSHIP", perPerson: true, stamp: "Hours per delivered job", body: () => <HeatByPerson /> },
  { id: "c5", title: "Training received", stamp: "Training Received task · by training category", body: () => <TrainingReceived /> },
  { id: "c6", title: "Training administered", stamp: "Training Administered task", body: () => <TrainingGiven /> },
  { id: "c7", title: "Average hours worked per week", badge: "MANAGERS + LEADERSHIP", perPerson: true, stamp: "Line = 40 h · weeks with time off use available hours", body: () => <AvgWeek /> },
  { id: "c8", title: "Each person's split of time", stamp: "Share of approved hours", body: () => <TimeSplit /> },
];

const CHIPS = ["WO type", "Customer", "Industry", "Site", "Person", "Team"];
const EMPTY: Record<DashKey, CatalogItem[]> = { ht: [], flow: [], train: [], board: [], mine: [] };

function Dashboards() {
  const params = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const persona = usePersona();
  const tab: DashKey = isDash(params.tab) ? params.tab : "ht";
  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<Record<DashKey, CatalogItem[]>>(EMPTY);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [chips, setChips] = useState<string[]>([]);
  const [hideOutliers, setHideOutliers] = useState(true);

  const current = DASHES.find((d) => d.key === tab)!;
  const seesPeople = SEES_PEOPLE.includes(persona.key);
  const tiles = tab === "ht" ? STARTING.filter((t) => !removed.includes(t.id) && (!t.perPerson || seesPeople)) : [];
  const extra = added[tab];
  const openWO = (wo: string) => nav(`/wo/${wo}`);

  const removeTile = (t: StartTile) => {
    setRemoved((r) => [...r, t.id]);
    toast.show(`Removed “${t.title}”`, () => setRemoved((r) => r.filter((x) => x !== t.id)));
  };
  const removeExtra = (c: CatalogItem) => {
    setAdded((a) => ({ ...a, [tab]: a[tab].filter((x) => x.name !== c.name) }));
    toast.show(`Removed “${c.name}”`, () => setAdded((a) => ({ ...a, [tab]: [...a[tab], c] })));
  };
  // The catalog's first chart is one of the starting tiles on Human Time.
  const starter = (name: string) => (tab === "ht" ? STARTING.find((t) => t.catalogName === name) : undefined);
  const isAdded = (name: string) => {
    const s = starter(name);
    return s ? !removed.includes(s.id) : extra.some((x) => x.name === name);
  };
  const toggle = (c: CatalogItem) => {
    const s = starter(c.name);
    if (s) {
      setRemoved((r) => (r.includes(s.id) ? r.filter((x) => x !== s.id) : [...r, s.id]));
      return;
    }
    setAdded((a) => ({ ...a, [tab]: a[tab].some((x) => x.name === c.name) ? a[tab].filter((x) => x.name !== c.name) : [...a[tab], c] }));
  };

  const tabItems: TabItem<DashKey | "new">[] = [
    ...DASHES.map((d) => ({ key: d.key, label: d.label, tag: d.tag })),
    { key: "new", label: <span className="font-normal text-muted">+ New dashboard</span> },
  ];

  return (
    <Page className="pb-8">
      <PageHeader
        title="Dashboards"
        actions={
          <>
            <span className="[&>div]:text-small">
              <DataStamp bordered={false}>Approved hours only · 46 h awaiting approval not included · calculated 8:02 am</DataStamp>
            </span>
            <Button size="sm" onClick={() => toast.show("Mock-up: export is not built yet")}>Export</Button>
            <Button size="sm" variant="secondary" onClick={() => setCatalogOpen(true)}>+ Add chart</Button>
          </>
        }
      >
        <Tabs
          items={tabItems}
          active={tab}
          onChange={(k) => {
            if (k === "new") {
              nav("/dashboards/mine");
              toast.show("New dashboards start as a personal copy");
            } else nav(`/dashboards/${k}`);
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <FilterChip active>Last 90 days ▾</FilterChip>
          {CHIPS.map((c) => (
            <FilterChip key={c} active={chips.includes(c)} onClick={() => setChips((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))}>
              {c} ▾
            </FilterChip>
          ))}
          <span className="ml-1.5 text-small text-ink">
            <Checkbox checked={hideOutliers} onChange={setHideOutliers} label="Hide outlier WOs" />
          </span>
        </div>

        {tiles.length + extra.length > 0 ? (
          <div className="grid items-start gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(380px,1fr))" }}>
            {tiles.map((t) => (
              <ChartTile
                key={t.id}
                title={t.title}
                sub={t.sub}
                badge={t.badge}
                stamp={hideOutliers ? `${t.stamp} · outliers hidden` : t.stamp}
                onRemove={() => removeTile(t)}
                onOpenList={t.opensList ? () => nav("/work-orders") : undefined}
              >
                {t.body(openWO)}
              </ChartTile>
            ))}
            {extra.map((c) => (
              <ChartTile key={c.name} title={c.name} sub={c.desc} badge={c.tag || undefined} stamp="Delivered jobs · needs 5 to show" dashed onRemove={() => removeExtra(c)}>
                <div className="flex flex-col items-center gap-1 py-6 text-center">
                  <b className="text-ink">Not enough data yet</b>
                  <span className="text-small text-muted">3 of 5 jobs so far</span>
                </div>
              </ChartTile>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2.5 rounded-card border border-dashed border-line-strong bg-surface p-12 text-center">
            <b className="text-[17px] text-ink">{current.label} has no charts yet</b>
            <span className="max-w-[440px] leading-normal">
              Pick charts from the catalog. You'll only see charts your role can add. Changing a shared dashboard saves a personal copy.
            </span>
            <Button variant="primary" onClick={() => setCatalogOpen(true)}>+ Add chart</Button>
          </div>
        )}
      </PageHeader>

      <ChartCatalog
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        isAdded={isAdded}
        onToggle={toggle}
        onDashboard={tab === "ht" ? "Human Time per work order" : undefined}
      />
    </Page>
  );
}

export const dashboardOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Dashboards }];
