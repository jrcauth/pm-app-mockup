import type { CSSProperties, ReactNode } from "react";
import { CHART, cx } from "@/ui";
import { DASH } from "@/mock/data";
import { Legend } from "./ChartTile";

// The eight starting charts on the Human Time dashboard, as plain divs (no chart library).

const pct = (n: number, max: number) => `${(n / max) * 100}%`;

function Bar({ width, color, height = 12, title }: { width: string; color: string; height?: number; title?: string }) {
  return <div title={title} className="rounded-r-[3px]" style={{ width, height, background: color }} />;
}

function Stacked({ segs, colors, width = "100%", height = 14 }: { segs: readonly number[]; colors: string[]; width?: string; height?: number }) {
  return (
    <div className="flex overflow-hidden rounded-[3px]" style={{ width, height }}>
      {segs.map((w, i) => (w > 0 ? <div key={i} style={{ width: `${w}%`, background: colors[i] }} /> : null))}
    </div>
  );
}

function Row({ cols, children, onClick, title }: { cols: string; children: ReactNode; onClick?: () => void; title?: string }) {
  return (
    <div
      onClick={onClick}
      title={title}
      className={cx("grid items-center gap-2 text-small", onClick && "-mx-1.5 cursor-pointer rounded-input px-1.5 hover:bg-mist")}
      style={{ gridTemplateColumns: cols }}
    >
      {children}
    </div>
  );
}

// 1. Human Time per work order
export function HtPerWo({ onOpen }: { onOpen: (wo: string) => void }) {
  const max = Math.max(...DASH.htPerWo.map((b) => b[2]));
  return (
    <>
      {DASH.htPerWo.map(([wo, lab, h]) => (
        <Row key={wo} cols="150px minmax(0,1fr) 40px" onClick={() => onOpen(wo)} title={`Open ${wo}`}>
          <span className="ellipsis text-ink"><b>{wo}</b> {lab}</span>
          <Bar width={pct(h, max)} color={CHART[0]} />
          <b className="num text-ink">{h}</b>
        </Row>
      ))}
    </>
  );
}

// 2. Human Time by task category, per WO (stacked)
export function HtByTask({ onOpen }: { onOpen: (wo: string) => void }) {
  const max = Math.max(...DASH.htByTask.map((b) => b[1]));
  return (
    <>
      {DASH.htByTask.map(([wo, h, segs]) => (
        <Row key={wo} cols="70px minmax(0,1fr) 36px" onClick={() => onOpen(wo)} title={`Open ${wo}`}>
          <b className="text-ink">{wo}</b>
          <Stacked segs={segs} colors={CHART} width={pct(h, max)} />
          <span className="num text-ink">{h}</span>
        </Row>
      ))}
      <Legend items={DASH.htTaskLegend.map((label, i) => ({ label, color: CHART[i] }))} />
    </>
  );
}

// Heat-matrix shading: the one computed colour allowed (brand green mixed with white).
function heatStyle(v: number | ""): CSSProperties {
  if (v === "") return { background: "var(--canvas)", color: "var(--text-muted)" };
  const t = Math.min(1, v / 80);
  const share = Math.round((0.1 + t * 0.75) * 100);
  return { background: `color-mix(in srgb, var(--usg-green) ${share}%, white)`, color: t > 0.5 ? "white" : "var(--text-strong)" };
}

function Heat({ cols, rows }: { cols: readonly string[]; rows: readonly (readonly [string, readonly (number | "")[]])[] }) {
  return (
    <div className="grid gap-[3px] text-small" style={{ gridTemplateColumns: `90px repeat(${cols.length},minmax(0,1fr))` }}>
      <span />
      {cols.map((c) => (
        <span key={c} className="ellipsis text-center text-label font-normal tracking-normal text-muted">{c}</span>
      ))}
      {rows.map(([t, cells]) => (
        <HeatRow key={t} label={t} cells={cells} />
      ))}
    </div>
  );
}

function HeatRow({ label, cells }: { label: string; cells: readonly (number | "")[] }) {
  return (
    <>
      <b className="ellipsis self-center text-ink">{label}</b>
      {cells.map((v, i) => (
        <span key={i} className="flex h-7 items-center justify-center rounded-[3px] font-semibold" style={heatStyle(v)}>
          {v}
        </span>
      ))}
    </>
  );
}

// 3. Avg HT per study type, by customer
export function HeatByCustomer() {
  return <Heat cols={DASH.heatCustomers} rows={DASH.heatByCustomer} />;
}

// 4. Avg HT per study type, by employee (managers + leadership)
export function HeatByPerson() {
  return <Heat cols={DASH.heatTypes} rows={DASH.heatByPerson} />;
}

// 5 + 6. Training received / administered
function Training({ rows, color }: { rows: readonly (readonly [string, number, string])[]; color: string }) {
  const max = Math.max(...rows.map((r) => r[1]));
  return (
    <>
      {rows.map(([n, h, cat]) => (
        <Row key={n} cols="90px minmax(0,1fr) 36px">
          <span className="ellipsis text-ink">{n}</span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <Bar width={pct(h, max)} color={color} height={10} />
            <span className="ellipsis text-label font-normal tracking-normal text-muted">{cat}</span>
          </div>
          <b className="num text-ink">{h}</b>
        </Row>
      ))}
    </>
  );
}
export const TrainingReceived = () => <Training rows={DASH.trainingReceived} color={CHART[1]} />;
export const TrainingGiven = () => <Training rows={DASH.trainingGiven} color={CHART[2]} />;

// 7. Average hours worked per week: scale 0–50 h, line at 40 h, red over 42 h.
export function AvgWeek() {
  return (
    <>
      {DASH.avgWeek.map(([n, h]) => (
        <Row key={n} cols="90px minmax(0,1fr) 36px">
          <span className="ellipsis text-ink">{n}</span>
          <div className="relative h-3">
            <Bar width={pct(h, 50)} color={h > 42 ? "var(--danger)" : CHART[0]} title={h > 42 ? "Over 42 h" : undefined} />
            <i className="absolute -bottom-[3px] -top-[3px] left-[80%] w-[1.5px] bg-ink" />
          </div>
          <b className="num text-ink">{h}</b>
        </Row>
      ))}
    </>
  );
}

// 8. Each person's split of time (100% stacked)
const SPLIT_COLORS = [CHART[0], CHART[3], CHART[4], CHART[1]];
export function TimeSplit() {
  return (
    <>
      {DASH.timeSplit.map(([n, segs]) => (
        <Row key={n} cols="90px minmax(0,1fr)">
          <span className="ellipsis text-ink">{n}</span>
          <Stacked segs={segs} colors={SPLIT_COLORS} />
        </Row>
      ))}
      <Legend items={DASH.timeSplitLegend.map((label, i) => ({ label, color: SPLIT_COLORS[i] }))} />
    </>
  );
}
