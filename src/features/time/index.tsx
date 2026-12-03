import { useState } from "react";
import type { ScreenOption } from "@/app/mockup";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { Button, MenuItem, PageHeader, PaceBar, TimesheetPill, useToast, type TimesheetState } from "@/ui";
import { MY_WEEK, REVIEW_WEEK, WORK_ORDERS, customerSite, type TimeGroup } from "@/mock/data";
import { WeekGrid } from "./WeekGrid";
import { WeekNav } from "./WeekNav";
import { FloatingMenu } from "./FloatingMenu";
import {
  availableHours, blankHours, buckets, dayHeads, fromMock, insertGroup, isGeneral, newLineId, noDaysOff, weekRange,
  type Hours, type Week, type WeekGroup,
} from "./week";

// ---------- Made-up pick lists ----------
type TaskPick = [task: string, sub: string];
const WO_TASKS: TaskPick[] = [
  ["Modeling", "Equipment Model"], ["Modeling", "Base Model"], ["Report", "Draft"], ["Report", "Post QC Edits"],
  ["Customer Communication", "Information Request"], ["Customer Communication", "Preliminary Results"], ["Project Administrative", "Job Setup"],
];
const GENERAL_TASKS: TaskPick[] = [
  ["Queue Meeting", "Engineering"], ["Training Received", "SoundPLAN"], ["Company Administrative", "Team Meetings"],
  ["Existing Customer Support", "Non-billable Customer Interactions"],
];
/** Operations logs as General with a class (time-only persona). */
const OPS_CLASSES: TaskPick[] = [
  ["Field Work", "Monitor deployment"], ["Field Work", "Monitor pickup"], ["Equipment", "Calibration"], ["Equipment", "Repair"],
  ["Queue Meeting", "Operations"], ["Travel", "Site travel"],
];
const OPS_WEEK: TimeGroup[] = [{ wo: "General", title: "", lines: [
  { task: "Field Work", sub: "Monitor deployment", hours: [6, 7, 3, "", "", "", ""] },
  { task: "Equipment", sub: "Calibration", hours: [1.5, "", 2, "", "", "", ""] },
  { task: "Queue Meeting", sub: "Operations", hours: [0.5, 0.5, 0.5, "", "", "", ""] },
] }];
const OPS_LAST: TimeGroup[] = [{ wo: "General", title: "", lines: [
  { task: "Field Work", sub: "Monitor pickup", hours: [5, 6, 7.5, "Hol", "Hol", "", ""] },
  { task: "Travel", sub: "Site travel", hours: [3, 2, "", "Hol", "Hol", "", ""] },
] }];

/** The task family that fits a WO's current status is listed first. */
function fitTask(status = "") {
  if (/model/i.test(status)) return "Modeling";
  if (/report/i.test(status)) return "Report";
  if (/cust/i.test(status)) return "Customer Communication";
  return "Project Administrative";
}
const sortFit = (status?: string) => {
  const fit = fitTask(status);
  return [...WO_TASKS.filter(([t]) => t === fit), ...WO_TASKS.filter(([t]) => t !== fit)];
};

interface Sheet { week: Week; state: TimesheetState }
const sameLine = (a: { task: string; sub: string }, b: { task: string; sub: string }) => a.task === b.task && a.sub === b.sub;

function initialSheets(timeOnly: boolean): Record<number, Sheet> {
  return {
    0: { week: fromMock(timeOnly ? OPS_WEEK : MY_WEEK), state: "Draft" },
    [-1]: { week: fromMock(timeOnly ? OPS_LAST : REVIEW_WEEK), state: timeOnly ? "Approved" : "Submitted" },
  };
}
const emptySheet = (timeOnly: boolean): Sheet => ({
  week: { groups: timeOnly ? [{ wo: "General", title: "", lines: [] }] : [], off: noDaysOff() },
  state: "Draft",
});

const linkBtn = "font-semibold text-brand hover:underline";

function MyTime() {
  const persona = usePersona();
  const timeOnly = persona.key === "timeonly";
  const toast = useToast();
  const [offset, setOffset] = useState(0);
  const [sheets, setSheets] = useState<Record<number, Sheet>>(() => initialSheets(timeOnly));

  const sheetAt = (o: number) => sheets[o] ?? emptySheet(timeOnly);
  const { week, state } = sheetAt(offset);
  const editable = state === "Draft" || state === "Sent back";
  const heads = dayHeads(offset);
  const b = buckets(week);

  const put = (next: Sheet) => setSheets((s) => ({ ...s, [offset]: next }));
  const setWeek = (fn: (w: Week) => Week) => setSheets((s) => {
    const cur = s[offset] ?? emptySheet(timeOnly);
    return { ...s, [offset]: { ...cur, week: fn(cur.week) } };
  });
  const withUndo = (text: string, prev: Sheet) => toast.show(text, () => put(prev));

  // ----- edits -----
  const onCell = (gi: number, li: number, d: number, v: Hours) => setWeek((w) => ({
    ...w,
    groups: w.groups.map((g, i) => i !== gi ? g : {
      ...g, lines: g.lines.map((l, j) => j !== li ? l : { ...l, hours: l.hours.map((h, k) => (k === d ? v : h)) }),
    }),
  }));

  const addLine = (wo: string, [task, sub]: TaskPick, meta?: Omit<WeekGroup, "lines">) => setWeek((w) => {
    const line = { id: newLineId(), task, sub, hours: blankHours() };
    const has = w.groups.find((g) => g.wo === wo);
    if (has) {
      if (has.lines.some((l) => sameLine(l, line))) return w;
      return { ...w, groups: w.groups.map((g) => (g.wo === wo ? { ...g, lines: [...g.lines, line] } : g)) };
    }
    const groups = [...w.groups];
    insertGroup(groups, { ...(meta ?? { wo, title: "" }), lines: [line] });
    return { ...w, groups };
  });

  const removeLine = (gi: number, li: number) => {
    const prev = sheetAt(offset);
    const l = prev.week.groups[gi].lines[li];
    setWeek((w) => ({
      ...w,
      groups: w.groups
        .map((g, i) => (i !== gi ? g : { ...g, lines: g.lines.filter((_, j) => j !== li) }))
        .filter((g) => g.lines.length || isGeneral(g)),
    }));
    withUndo(`Deleted ${l.task} · ${l.sub}`, prev);
  };

  const toggleOos = (gi: number, li: number) => setWeek((w) => ({
    ...w,
    groups: w.groups.map((g, i) => (i !== gi ? g : { ...g, lines: g.lines.map((l, j) => (j !== li ? l : { ...l, oos: !l.oos })) })),
  }));

  const toggleTimeOff = (d: number) => {
    const prev = sheetAt(offset);
    const on = prev.week.off[d] === "PTO";
    setWeek((w) => ({
      off: w.off.map((o, i) => (i === d ? (on ? "" : "PTO") : o)),
      groups: on ? w.groups : w.groups.map((g) => ({ ...g, lines: g.lines.map((l) => ({ ...l, hours: l.hours.map((h, i) => (i === d ? "" : h)) })) })),
    }));
    withUndo(on ? `Removed time off on ${heads[d]}` : `Added PTO on ${heads[d]}`, prev);
  };

  const copyLastWeek = () => {
    const prev = sheetAt(offset);
    const last = sheetAt(offset - 1).week;
    let n = 0;
    const groups = prev.week.groups.map((g) => ({ ...g, lines: [...g.lines] }));
    for (const lg of last.groups) {
      if (lg.status === "Delivered") continue; // no new hours on Delivered work orders
      let g = groups.find((x) => x.wo === lg.wo);
      if (!g) {
        g = { wo: lg.wo, title: lg.title, status: lg.status, holder: lg.holder, lines: [] };
        insertGroup(groups, g);
      }
      for (const l of lg.lines) {
        if (g.lines.some((x) => sameLine(x, l))) continue;
        g.lines.push({ id: newLineId(), task: l.task, sub: l.sub, oos: l.oos, hours: blankHours() });
        n += 1;
      }
    }
    if (!n) { toast.show("Nothing new to copy from last week"); return; }
    put({ ...prev, week: { ...prev.week, groups } });
    withUndo(`Copied ${n} row${n > 1 ? "s" : ""} from last week`, prev);
  };

  const submit = () => {
    const prev = sheetAt(offset);
    put({ ...prev, state: "Submitted" });
    withUndo(`Submitted ${weekRange(offset)}`, prev);
  };

  // ----- pickers -----
  const taskMenu = (picks: TaskPick[], onPick: (p: TaskPick) => void) => (close: () => void) => (
    <>
      {picks.map((p) => (
        <MenuItem key={p.join("·")} onClick={() => { onPick(p); close(); }}>
          {p[0]} <span className="text-muted">· {p[1]}</span>
        </MenuItem>
      ))}
    </>
  );
  const generalPicks = timeOnly ? OPS_CLASSES : GENERAL_TASKS;
  const inGrid = new Set(week.groups.map((g) => g.wo));
  const openWOs = WORK_ORDERS.filter((w) => w.status !== "Delivered" && !inGrid.has(w.wo))
    .sort((x, y) => Number(y.eng === persona.initials) - Number(x.eng === persona.initials))
    .slice(0, 7);

  const addTask = (g: WeekGroup) => {
    const gen = isGeneral(g);
    return (
      <>
        <FloatingMenu trigger={(t) => <button onClick={t} className={`text-small ${linkBtn}`}>+ Task</button>}>
          {taskMenu(gen ? generalPicks : sortFit(g.status), (p) => addLine(g.wo, p))}
        </FloatingMenu>
        {!gen && <span className="ml-1 text-small text-muted">· {fitTask(g.status)} tasks listed first</span>}
      </>
    );
  };

  const lineMenu = (gi: number, li: number) => {
    if (!editable) return <span />;
    const g = week.groups[gi];
    const l = g.lines[li];
    return (
      <FloatingMenu
        align="right"
        trigger={(t) => (
          <button tabIndex={-1} onClick={t} aria-label="Line actions" style={{ color: "var(--chart-5)" }} className="h-7 w-7 rounded-full hover:bg-mist">⋯</button>
        )}
      >
        {(close) => (
          <>
            {!isGeneral(g) && <MenuItem onClick={() => { toggleOos(gi, li); close(); }}>{l.oos ? "Mark in scope" : "Mark out of scope"}</MenuItem>}
            <MenuItem onClick={() => { close(); toast.show("Comment box opens here"); }}>Add comment</MenuItem>
            <MenuItem onClick={() => { close(); removeLine(gi, li); }}>Delete line</MenuItem>
          </>
        )}
      </FloatingMenu>
    );
  };

  const footer = (
    <div className="flex flex-wrap items-center gap-4 border-b border-line px-3.5 py-2.5">
      {editable && (
        <>
          {!timeOnly && (
            <FloatingMenu trigger={(t) => <button onClick={t} className={linkBtn}>+ Add work order</button>}>
              {(close) => (
                <>
                  {openWOs.map((w) => (
                    <MenuItem key={w.wo} onClick={() => {
                      addLine(w.wo, sortFit(w.status)[0], { wo: w.wo, title: customerSite(w), status: w.status, holder: w.holder });
                      close();
                    }}>
                      <b>{w.wo}</b> <span className="text-muted">{customerSite(w)}</span>
                    </MenuItem>
                  ))}
                </>
              )}
            </FloatingMenu>
          )}
          <FloatingMenu trigger={(t) => <button onClick={t} className={linkBtn}>+ General</button>}>
            {taskMenu(generalPicks, (p) => addLine("General", p))}
          </FloatingMenu>
          <FloatingMenu trigger={(t) => <button onClick={t} className={linkBtn}>+ Time off</button>}>
            {(close) => (
              <>
                {heads.slice(0, 5).map((h, d) => (
                  <MenuItem key={h} muted={week.off[d] === "Hol"} onClick={() => { if (week.off[d] !== "Hol") toggleTimeOff(d); close(); }}>
                    {h} <span className="text-muted">{week.off[d] === "PTO" ? "· remove PTO" : week.off[d] === "Hol" ? "· company holiday" : "· PTO, 8 h"}</span>
                  </MenuItem>
                ))}
              </>
            )}
          </FloatingMenu>
        </>
      )}
      <span className="ml-auto text-small text-muted">
        {timeOnly ? "Operations logs all time as General, with a class." : "If a work order exists for the work, log it there. General is only for work with no WO."}
      </span>
    </div>
  );

  return (
    <Page>
      <PageHeader
        title="My time"
        meta={
          <span className="inline-flex items-center gap-2.5">
            <WeekNav labelClass="text-body" label={weekRange(offset)} onPrev={() => setOffset((o) => o - 1)} onNext={() => setOffset((o) => o + 1)} />
            <TimesheetPill state={state} />
          </span>
        }
        actions={
          <>
            <PaceBar compact logged={b.total} available={availableHours(week)} wo={b.wo} general={b.general} />
            <Button variant="neutral" onClick={copyLastWeek} disabled={!editable}>Copy last week's rows</Button>
            <Button variant="primary" onClick={submit} disabled={!editable || b.total === 0}>Submit week</Button>
          </>
        }
      />
      <div className="flex flex-col gap-3 px-6 pb-8 pt-3">
        <WeekGrid
          key={offset}
          week={week}
          mode="edit"
          heads={heads}
          today={offset === 0 ? 2 : -1}
          readOnly={!editable}
          subLabel={timeOnly ? "Class" : "Sub-task"}
          groupHint={(g) => (isGeneral(g) ? (timeOnly ? "Pick a class for each line" : "Only for work with no work order · comment required") : null)}
          onCell={onCell}
          addTask={editable ? addTask : undefined}
          lineActions={(_, gi, li) => lineMenu(gi, li)}
          footer={footer}
        />
        <div className="text-small text-muted">
          {editable
            ? "Typing a number saves it as a draft. Tab moves across, Enter moves down. Tasks that fit the WO's status are listed first."
            : state === "Approved"
              ? "This week is approved and locked. A manager can reopen it with a reason."
              : "This week is submitted. Your approver can send it back if something needs fixing."}
        </div>
      </div>
    </Page>
  );
}

// Re-mount per persona so the time-only sheet starts fresh.
function MyTimeScreen() {
  const p = usePersona();
  return <MyTime key={p.key} />;
}

export const timeOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: MyTimeScreen }];
