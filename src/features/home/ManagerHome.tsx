import { useNavigate } from "react-router-dom";
import { usePersona } from "@/app/mockup";
import { Button, holderTone, MenuItem, Popover, StatTile, TypeTag, useToast } from "@/ui";
import { customerSite, PEOPLE, prioritised, WHO_HAS_ROOM, type WorkOrder } from "@/mock/data";
import { ACTIVE_JOBS_LABEL, DATA_HEALTH, MANAGER_TILES, TIME_WAITING, TODAY_LABEL } from "./data";
import { Greeting, HolderChip, HomeBody, ListCard, ListRow, PlainCard } from "./parts";

const ENGINEERS = PEOPLE.filter((p) => p.role === "Engineer" && p.department === "Engineering" && p.active);
const roomFor = (name: string) => WHO_HAS_ROOM.find((r) => r.name === name);

function AssignMenu({ wo }: { wo: WorkOrder }) {
  const toast = useToast();
  return (
    <span onClick={(e) => e.stopPropagation()} className="flex-none">
      <Popover
        align="right"
        trigger={(toggle) => (
          <button
            type="button"
            onClick={toggle}
            className="inline-flex h-control-sm items-center gap-1.5 rounded-input border-[1.5px] border-dashed border-line-strong px-2.5 text-small font-semibold text-muted hover:bg-mist"
          >
            Assign engineer ▾
          </button>
        )}
      >
        {(close) => (
          <>
            {ENGINEERS.map((p) => {
              const room = roomFor(p.name);
              return (
                <MenuItem key={p.login} onClick={() => { close(); toast.show(`Assigned ${wo.wo} to ${p.name} and started it`); }}>
                  <span className="flex-1 whitespace-nowrap">{p.name}</span>
                  {room && <span className="whitespace-nowrap text-small text-muted">{room.jobs} jobs · {room.hours} h</span>}
                </MenuItem>
              );
            })}
          </>
        )}
      </Popover>
    </span>
  );
}

/** Manager and super-user home: tiles that open the Schedule, unassigned, stuck, team hours, approvals. */
export function ManagerHome() {
  const me = usePersona();
  const nav = useNavigate();
  const open = (w: WorkOrder) => nav(`/wo/${encodeURIComponent(w.wo)}`);
  const ordered = prioritised();
  const unassigned = ordered.filter((w) => !w.eng);
  const stuck = ordered.filter((w) => w.days > 14);

  return (
    <HomeBody>
      <Greeting title={`Good morning, ${me.first}`} meta={`${TODAY_LABEL} · ${ACTIVE_JOBS_LABEL}`} />

      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        {MANAGER_TILES.map((t) => (
          <StatTile
            key={t.label}
            label={t.label}
            value={t.n}
            valueColor={t.tone === "danger" ? "var(--danger)" : t.tone ? holderTone(t.tone).fg : undefined}
            cta={`${t.cta} →`}
            onClick={() => nav(`/schedule?view=${t.view}`)}
          />
        ))}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(400px,1fr))] items-start gap-4">
        <div className="flex min-w-0 flex-col gap-4">
          <ListCard title="Unassigned" aside="assigning offers to start the job">
            {unassigned.map((w) => (
              <ListRow key={w.wo} onClick={() => open(w)}>
                <TypeTag type={w.type} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="ellipsis text-ink"><b>{w.wo}</b> · {customerSite(w)}</span>
                  <span className="text-small text-muted">received {w.days} d ago · due {w.due}</span>
                </div>
                <AssignMenu wo={w} />
              </ListRow>
            ))}
          </ListCard>

          <ListCard title="Stuck, and with whom" aside="over 14 days in one status">
            {stuck.map((w) => (
              <ListRow key={w.wo} onClick={() => open(w)}>
                <b className="text-ink">{w.wo}</b>
                <span className="ellipsis min-w-0 flex-1">{w.status}</span>
                <HolderChip holder={w.holder}>{w.flag === "hold" ? "On hold" : w.holder}</HolderChip>
                <b className="w-10 text-right text-danger">{w.days} d</b>
              </ListRow>
            ))}
          </ListCard>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <PlainCard>
            <div className="flex items-baseline">
              <h2 className="m-0 text-section text-ink">Team this week</h2>
              <span className="ml-auto text-small text-muted">active jobs · hours logged this week</span>
            </div>
            {WHO_HAS_ROOM.map((p) => {
              // Bars compare people to each other, not to a 40 h week (D185).
              const most = Math.max(...WHO_HAS_ROOM.map((x) => x.hours));
              const jobs = p.jobs.startsWith("QC ") ? `${p.jobs.slice(3)} QC jobs` : `${p.jobs} jobs`;
              return (
                <div key={p.name} className="grid grid-cols-[90px_minmax(0,1fr)_90px] items-center gap-2.5">
                  <span className="ellipsis text-ink">{p.name}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-sunken">
                    <div className="h-full" style={{ width: `${(p.hours / most) * 100}%`, background: "var(--chart-1)" }} />
                  </div>
                  <span className="text-right text-small">{jobs} · {p.hours} h</span>
                </div>
              );
            })}
          </PlainCard>

          <PlainCard className="flex items-center gap-3 px-4 py-3.5">
            <div className="flex flex-1 flex-col gap-0.5">
              <h2 className="m-0 text-section text-ink">Time waiting on you</h2>
              <span className="text-small">{TIME_WAITING}</span>
            </div>
            <Button variant="primary" onClick={() => nav("/approvals")}>Review</Button>
          </PlainCard>

          {me.key === "admin" && (
            <PlainCard className="flex flex-col gap-2 px-4 py-3.5">
              <div className="flex items-baseline">
                <h2 className="m-0 text-section text-ink">Data health</h2>
                <span className="ml-auto text-small text-muted">{DATA_HEALTH.checked}</span>
              </div>
              {DATA_HEALTH.rows.map((r) => (
                <div key={r.label} className="flex justify-between gap-3">
                  <span>{r.label}</span>
                  <b className="text-ink">{r.value}</b>
                </div>
              ))}
            </PlainCard>
          )}
        </div>
      </div>
    </HomeBody>
  );
}
