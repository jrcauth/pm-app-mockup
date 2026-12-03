import { Link } from "react-router-dom";
import { DATA_CHECKS, MISSING_FIELDS, SKIPPED_STATUSES } from "@/mock/data";
import { CHART, cx, DataStamp } from "@/ui";
import { ListCard } from "./GridTable";

const CAPTURE = [
  { label: "on the day", pct: 71, color: CHART[0] },
  { label: "backdated", pct: 14, color: CHART[1] },
  { label: "filled on skip", pct: 6, color: CHART[3] },
  { label: "did not happen", pct: 4, color: CHART[4] },
  { label: "unknown", pct: 2, color: "var(--border-strong)" },
  { label: "imported", pct: 3, color: CHART[2] },
];

// Where each weekly check's "View" goes.
const CHECK_LINK: Record<string, string> = {
  "General time for a customer with an open WO": "/approvals",
  "Hours on Delivered WOs": "/approvals",
  "Working days with no hours and no time off": "/approvals",
  "Jobs not moved in 14 days": "/work-orders",
  "Entries over 10 h in a day": "/approvals",
};

function ChartCard({ title, sub, stamp, children }: { title: string; sub: string; stamp: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[9px] rounded-card border border-line bg-surface p-3.5">
      <b className="text-section text-ink">{title}</b>
      <span className="-mt-1.5 text-small text-muted">{sub}</span>
      {children}
      <div className="border-t border-line-row pt-[7px]">
        <DataStamp bordered={false}>{stamp}</DataStamp>
      </div>
    </div>
  );
}

// Data health (N35): what people skip, how dates were captured, what's missing, weekly checks.
export function HealthTab() {
  return (
    <div className="grid items-start gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(360px,1fr))" }}>
      <ChartCard title="Most-skipped statuses" sub="Share of jobs that jumped over each status · candidates to merge in a release" stamp="Jobs since launch · calculated 8:02 am">
        {SKIPPED_STATUSES.map(([s, t, pct]) => (
          <div key={s} className="grid items-center gap-2 text-small" style={{ gridTemplateColumns: "minmax(0,1fr) 120px 40px" }}>
            <span className="ellipsis text-ink">{s} <span className="text-muted">· {t}</span></span>
            <div className="h-2.5 rounded-r-[3px]" style={{ width: `${pct}%`, background: CHART[2] }} />
            <b className="num text-ink">{pct}%</b>
          </div>
        ))}
      </ChartCard>

      <ChartCard title="How milestone dates were captured" sub="Since launch · 412 milestone records" stamp="Milestone records · calculated 8:02 am">
        <div className="flex h-[22px] overflow-hidden rounded-[4px]">
          {CAPTURE.map((c) => (
            <div key={c.label} title={`${c.pct}% ${c.label}`} style={{ width: `${c.pct}%`, background: c.color }} />
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-small">
          {CAPTURE.map((c) => (
            <span key={c.label} className="flex items-center gap-[5px]">
              <i className="h-[9px] w-[9px] rounded-[2px]" style={{ background: c.color }} />
              <b className="text-ink">{c.pct}%</b> {c.label}
            </span>
          ))}
        </div>
      </ChartCard>

      <ListCard title={`Missing fields on active jobs · ${MISSING_FIELDS.length}`}>
        {MISSING_FIELDS.map(([wo, f, w]) => (
          <div key={wo + f} className="grid min-h-[34px] items-center gap-2.5 border-b border-line-row px-3.5 last:border-b-0" style={{ gridTemplateColumns: "84px minmax(0,1fr) auto" }}>
            <Link to={`/wo/${wo}`} className="font-bold">{wo}</Link>
            <span className="text-ink">{f}</span>
            <span className="text-small text-muted">{w}</span>
          </div>
        ))}
      </ListCard>

      <ListCard title="Weekly data check">
        {DATA_CHECKS.map(([t, n, bad]) => (
          <div key={t} className="flex min-h-[34px] items-center gap-2.5 border-b border-line-row px-3.5 last:border-b-0">
            <span className="flex-1 text-ink">{t}</span>
            <b className={cx("num", bad ? "text-danger" : "text-ink")}>{n}</b>
            <Link to={CHECK_LINK[t] ?? "/work-orders"} className="text-small font-semibold">View</Link>
          </div>
        ))}
        <div className="px-3.5 py-2">
          <DataStamp bordered={false}>Week of Nov 23 · run Monday 6:00 am</DataStamp>
        </div>
      </ListCard>
    </div>
  );
}
