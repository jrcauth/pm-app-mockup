import { useNavigate } from "react-router-dom";
import { usePersona } from "@/app/mockup";
import { useActions } from "@/app/actions";
import { Button, NextStepButton, StatusPill, TypeTag } from "@/ui";
import { customerSite, findWO, MY_WEEK, prioritised, type WorkOrder } from "@/mock/data";
import { ENGINEER_WEEK, SENT_BACK, WAITING_WOS } from "./data";
import { dueClass, Greeting, HolderChip, HomeBody, ListCard, ListRow, WeekPaceCard } from "./parts";

const sumHours = (groups: typeof MY_WEEK) =>
  groups.reduce((s, g) => s + g.lines.reduce((t, l) => t + l.hours.reduce<number>((u, h) => u + (typeof h === "number" ? h : 0), 0), 0), 0);

/** Engineer home: pace, your move, sent back, waiting on someone else, due in 14 days. */
export function EngineerHome() {
  const me = usePersona();
  const nav = useNavigate();
  const { moveNext } = useActions();
  const open = (w: WorkOrder) => nav(`/wo/${encodeURIComponent(w.wo)}`);

  const wo = sumHours(MY_WEEK.filter((g) => g.wo !== "General"));
  const general = sumHours(MY_WEEK.filter((g) => g.wo === "General"));
  const mine = prioritised().filter((w) => w.eng === me.initials);
  const yourMove = mine.filter((w) => w.holder === "Urban");
  const waiting = WAITING_WOS.map(findWO).filter((w): w is WorkOrder => !!w);
  const due14 = mine.filter((w) => w.due !== "—");

  return (
    <HomeBody>
      <Greeting title={`Good morning, ${me.first}`} />
      <WeekPaceCard
        {...ENGINEER_WEEK}
        logged={wo + general}
        wo={wo}
        general={general}
        action={<Button variant="secondary" onClick={() => nav("/time")}>Open timesheet</Button>}
      />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(380px,1fr))] items-start gap-4">
        <ListCard title="Your move" badge={yourMove.length} aside="jobs where you hold the ball">
          {yourMove.map((w) => (
            <ListRow key={w.wo} onClick={() => open(w)} className="flex items-center gap-3 py-2.5">
              <TypeTag type={w.type} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="ellipsis text-ink"><b>{w.wo}</b> · {customerSite(w)}</div>
                <div className="flex min-w-0 items-center gap-2 text-small text-muted">
                  <StatusPill status={w.status} holder={w.holder} />
                  <span className="whitespace-nowrap">
                    {w.days} d in status · due <span className={dueClass(w.dueLate)}>{w.due}</span>
                  </span>
                </div>
              </div>
              {w.next && <NextStepButton label={w.next} onClick={() => moveNext(w)} />}
            </ListRow>
          ))}
        </ListCard>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-3 rounded-card border border-wheat-line bg-wheat px-4 py-3">
            <div className="flex flex-1 flex-col gap-0.5">
              <b className="text-ink">{SENT_BACK.title}</b>
              <span className="text-small text-body">{SENT_BACK.detail}</span>
            </div>
            <Button variant="primary" size="sm" onClick={() => nav("/time")}>Fix</Button>
          </div>

          <ListCard title="Waiting on someone else" aside="your jobs">
            {waiting.map((w) => (
              <ListRow key={w.wo} onClick={() => open(w)}>
                <b className="text-ink">{w.wo}</b>
                <span className="ellipsis min-w-0 flex-1">{customerSite(w)}</span>
                <HolderChip holder={w.holder}>{w.holder} · {w.days} d</HolderChip>
              </ListRow>
            ))}
          </ListCard>

          <ListCard title="Due in the next 14 days">
            {due14.map((w) => (
              <ListRow key={w.wo} onClick={() => open(w)} className="grid grid-cols-[64px_84px_minmax(0,1fr)] gap-2.5 py-[9px]">
                <b className={w.dueLate ? "text-danger" : "text-ink"}>{w.due}</b>
                <b className="text-ink">{w.wo}</b>
                <span className="ellipsis">{w.status}</span>
              </ListRow>
            ))}
          </ListCard>
        </div>
      </div>
    </HomeBody>
  );
}
