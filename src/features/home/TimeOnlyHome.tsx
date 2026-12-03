import { useNavigate } from "react-router-dom";
import { usePersona } from "@/app/mockup";
import { Button, cx } from "@/ui";
import { TIMEONLY_DAYS, TIMEONLY_RECENT, TIMEONLY_WEEK } from "./data";
import { Greeting, HomeBody, ListCard, ListRow, PlainCard, WeekPaceCard } from "./parts";

/** Time-only home (Operations): pace, this week by day, recent General entries. No job lists. */
export function TimeOnlyHome() {
  const me = usePersona();
  const nav = useNavigate();
  return (
    <HomeBody>
      <Greeting title={`Good morning, ${me.first}`} />
      <WeekPaceCard
        {...TIMEONLY_WEEK}
        logged={TIMEONLY_WEEK.wo + TIMEONLY_WEEK.general}
        action={<Button variant="secondary" onClick={() => nav("/time")}>Open timesheet</Button>}
      />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] items-start gap-4">
        <PlainCard className="flex flex-col gap-3 p-4">
          <h2 className="m-0 text-section text-ink">This week by day</h2>
          <div className="grid grid-cols-7 gap-1.5 text-center text-small">
            {TIMEONLY_DAYS.map((d) => (
              <span key={d.day} className={cx(d.today && "font-bold text-brand", d.weekend && "text-muted")}>{d.day}</span>
            ))}
            {TIMEONLY_DAYS.map((d) =>
              d.weekend ? <span key={d.day} /> : d.hours === "" ? (
                <span key={d.day} className="text-section font-normal text-line-strong">—</span>
              ) : (
                <b key={d.day} className="text-section text-ink">{d.hours}</b>
              ),
            )}
          </div>
          <p className="m-0 text-small leading-normal text-muted">
            Operations work is logged as <b>General</b>. Pick the class that fits (Permanent, 32′, 24′, Continuous Monitoring) and add a comment.
          </p>
        </PlainCard>

        <ListCard title="Recent entries">
          {TIMEONLY_RECENT.map((e) => (
            <ListRow key={e.date} className="grid grid-cols-[70px_minmax(0,1fr)_40px] gap-2.5 py-[9px]">
              <span>{e.date}</span>
              <span className="text-ink">
                {e.task} · {e.sub} <span className="text-muted">· {e.cls}</span>
              </span>
              <b className="text-right text-ink">{e.hours}</b>
            </ListRow>
          ))}
        </ListCard>
      </div>
    </HomeBody>
  );
}
