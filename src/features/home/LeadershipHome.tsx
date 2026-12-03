import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, DataStamp, holderTone, Segmented, type Holder } from "@/ui";
import { customerSite, findWO, HT_BY_TYPE, ON_FIRE } from "@/mock/data";
import { SCORE_BY_PERIOD, TEAM_TIME, WAIT_SHARE, type Period } from "./data";
import { FigureTile, HomeBody, ListCard, ListRow, PlainCard } from "./parts";

const PERIODS: readonly Period[] = ["Month", "Quarter", "Year"];

// Bar fill per holder. Customer uses its dot colour so the yellow reads as a bar; labels use the fg colour.
const barFill = (h: Holder) => (h === "Customer" ? "var(--holder-customer-dot)" : holderTone(h).fg);

/** Leadership home: scorecard tiles, where jobs wait, Human Time by type, on fire, team time. */
export function LeadershipHome() {
  const nav = useNavigate();
  const [period, setPeriod] = useState<Period>("Quarter");
  const score = SCORE_BY_PERIOD[period];
  const maxHt = Math.max(...HT_BY_TYPE.map(([, h]) => h));

  return (
    <HomeBody>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-page text-ink">Scorecard</h1>
        <Segmented size="sm" options={PERIODS} value={period} onChange={setPeriod} />
        <span className="text-small text-muted">{score.compare}</span>
        <span className="ml-auto">
          <DataStamp bordered={false} />
        </span>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
        {score.tiles.map((t) => (
          <FigureTile key={t.label} big label={t.label} value={t.value} delta={t.delta} deltaGood={t.good} def={t.def} />
        ))}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(400px,1fr))] items-start gap-4">
        <PlainCard className="flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-section text-ink">Where jobs wait</h2>
            <span className="text-small text-muted">Share of calendar days on active jobs, by who holds the ball</span>
          </div>
          <div className="flex h-[26px] overflow-hidden rounded-flag">
            {WAIT_SHARE.map((s) => (
              <div key={s.holder} title={`${s.holder} ${s.pct}%`} style={{ width: `${s.pct}%`, background: barFill(s.holder) }} />
            ))}
          </div>
          <div className="flex flex-wrap gap-3.5 text-small">
            {WAIT_SHARE.map((s) => (
              <span key={s.holder}>
                <b style={{ color: holderTone(s.holder).fg }}>{s.pct}%</b> {s.holder}
              </span>
            ))}
          </div>
        </PlainCard>

        <PlainCard className="flex flex-col gap-2.5 p-4">
          <h2 className="m-0 text-section text-ink">Avg Human Time per job, by type</h2>
          {HT_BY_TYPE.map(([type, h]) => (
            <div key={type} className="grid grid-cols-[44px_minmax(0,1fr)_48px] items-center gap-2.5">
              <b className="text-small text-ink">{type}</b>
              <div className="h-3.5 rounded-r-[3px] bg-brand" style={{ width: `${Math.round((h / maxHt) * 100)}%` }} />
              <span className="text-right text-small text-ink">{h} h</span>
            </div>
          ))}
        </PlainCard>

        <ListCard title="On fire">
          {ON_FIRE.map((r) => {
            const w = findWO(r.wo);
            return (
              <ListRow key={r.wo} onClick={() => nav(`/wo/${encodeURIComponent(r.wo)}`)}>
                <b className="text-ink">{r.wo}</b>
                <span className="ellipsis min-w-0 flex-1">{w ? customerSite(w) : ""}</span>
                <span className="flex-none text-small font-semibold text-danger">{r.why}</span>
              </ListRow>
            );
          })}
        </ListCard>

        <PlainCard className="flex items-center gap-3 px-4 py-3.5">
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 className="m-0 text-section text-ink">Your team's time</h2>
            <span className="text-small">{TEAM_TIME}</span>
          </div>
          <Button variant="secondary" onClick={() => nav("/approvals")}>Approve</Button>
        </PlainCard>
      </div>
    </HomeBody>
  );
}
