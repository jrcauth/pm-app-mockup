import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import type { ScreenOption } from "@/app/mockup";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { Button, MenuItem, PageHeader, PaceBar, TimesheetPill, useToast, type TimesheetState } from "@/ui";
import { MY_WEEK, REVIEW_WEEK, customerSite, findWO, type TimeGroup, type WorkOrder } from "@/mock/data";
import { WeekGrid } from "./WeekGrid";
import { WeekNav } from "./WeekNav";
import { FloatingMenu } from "./FloatingMenu";
import { WoPicker, type PickerLook, type WoPick } from "./WoPicker";
import { fitTask, taskKey } from "./tasks";
import {
  availableHours, blankHours, buckets, dayHeads, fromMock, insertGroup, isGeneral, newLineId, noDaysOff, weekRange,
  type Hours, type Week, type WeekGroup,
} from "./week";

// ---------- Made-up pick lists ----------
type TaskPick = [task: string, sub: string];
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

interface PickerState { start?: WorkOrder | null; query?: string; anchor?: DOMRect | null }

function MyTime({ look }: { look: PickerLook }) {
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
  const [picker, setPicker] = useState<PickerState | null>(null);
  const [focusLine, setFocusLine] = useState<string | null>(null);
  const trigger = useRef<HTMLSpanElement>(null);
  const canAddWO = !timeOnly && editable;
  const openPicker = (o: PickerState = {}) => setPicker({ anchor: trigger.current?.getBoundingClientRect() ?? null, ...o });

  // "+ Log time" in the top bar lands here with ?add=1 and opens the picker; "/" opens it from the page.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (!params.get("add")) return;
    if (canAddWO) openPicker();
    params.delete("add");
    setParams(params, { replace: true });
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!canAddWO) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA/.test(t.tagName)) { e.preventDefault(); openPicker(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [canAddWO]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new row puts the cursor in today's cell (or Monday on another week).
  useEffect(() => {
    if (!focusLine) return;
    const d = offset === 0 ? 2 : 0;
    const el = document.querySelector<HTMLInputElement>(`[data-line="${focusLine}"] [data-cell$="-${d}"] input`);
    if (el) { el.focus(); el.select(); }
    setFocusLine(null);
  }, [focusLine, week, offset]);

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

  const addLine = (wo: string, [task, sub]: TaskPick, meta?: Omit<WeekGroup, "lines">, oos = false) => {
    const id = newLineId();
    setWeek((w) => {
    const line = { id, task, sub, oos, hours: blankHours() };
    const has = w.groups.find((g) => g.wo === wo);
    if (has) {
      if (has.lines.some((l) => sameLine(l, line))) return w;
      return { ...w, groups: w.groups.map((g) => (g.wo === wo ? { ...g, lines: [...g.lines, line] } : g)) };
    }
    const groups = [...w.groups];
    insertGroup(groups, { ...(meta ?? { wo, title: "" }), lines: [line] });
    return { ...w, groups };
    });
    return id;
  };

  const onPick = (p: WoPick) => {
    const prev = sheetAt(offset);
    setPicker(null);
    setFocusLine(addLine(p.wo.wo, [p.task, p.sub], { wo: p.wo.wo, title: customerSite(p.wo), status: p.wo.status, holder: p.wo.holder }, p.oos));
    withUndo(`Added ${p.wo.wo} · ${p.task} · ${p.sub}${p.oos ? " · out of scope" : ""}`, prev);
  };
  const onSheet: Record<string, Set<string>> = Object.fromEntries(
    week.groups.filter((g) => !isGeneral(g)).map((g) => [g.wo, new Set(g.lines.map((l) => taskKey(l.task, l.sub)))]),
  );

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
  const addTask = (g: WeekGroup) => {
    if (isGeneral(g)) {
      return (
        <FloatingMenu trigger={(t) => <button onClick={t} className={`text-small ${linkBtn}`}>+ Task</button>}>
          {taskMenu(generalPicks, (p) => addLine(g.wo, p))}
        </FloatingMenu>
      );
    }
    const w = findWO(g.wo);
    if (!w) return null;
    return (
      <>
        <button onClick={(e) => openPicker({ start: w, anchor: e.currentTarget.getBoundingClientRect() })} className={`text-small ${linkBtn}`}>+ Task</button>
        <span className="ml-1 text-small text-muted">· {fitTask(w.status)} tasks listed first</span>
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

  const addWO = !canAddWO ? null : look === "dropdown" ? (
    <span ref={trigger} className="inline-flex">
      <button
        type="button"
        onClick={() => openPicker()}
        onKeyDown={(e) => {
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && e.key !== " ") { e.preventDefault(); openPicker({ query: e.key }); }
        }}
        className="flex h-10 w-[460px] items-center gap-2.5 rounded-input border-[1.5px] border-brand bg-surface px-3 text-left hover:bg-mist"
      >
        <Plus size={17} strokeWidth={2.25} className="flex-none text-brand" />
        <span className="ellipsis flex-1 text-muted"><b className="text-brand">Add work order</b> · search WO#, customer or site</span>
        <kbd className="flex-none rounded-[4px] border border-line px-1.5 text-label font-normal tracking-normal text-muted">/</kbd>
      </button>
    </span>
  ) : (
    <span ref={trigger} className="inline-flex items-center gap-2">
      <Button variant="primary" icon={<Plus size={16} strokeWidth={2.25} />} onClick={() => openPicker()}>Add work order</Button>
      <span className="text-small text-muted">or press <kbd className="rounded-[4px] border border-line px-1.5 text-label font-normal tracking-normal">/</kbd></span>
    </span>
  );

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2.5">
      {addWO}
      {editable && (
        <>
          <FloatingMenu trigger={(t) => <Button variant={timeOnly ? "primary" : "neutral"} onClick={t}>+ General</Button>}>
            {taskMenu(generalPicks, (p) => addLine("General", p))}
          </FloatingMenu>
          <FloatingMenu trigger={(t) => <Button variant="neutral" onClick={t}>+ Time off</Button>}>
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
          <Button variant="ghost" className="ml-auto" onClick={copyLastWeek}>Copy last week's rows</Button>
        </>
      )}
    </div>
  );

  const hasRows = week.groups.some((g) => g.lines.length);
  const footer = hasRows ? undefined : (
    <div className="border-b border-line px-3.5 py-6 text-center text-muted">
      {timeOnly ? "Nothing on this week yet. Add a General row, or copy last week's rows." : "Nothing on this week yet. Add a work order, or copy last week's rows."}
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
            <Button variant="primary" onClick={submit} disabled={!editable || b.total === 0}>Submit week</Button>
          </>
        }
      />
      <div className="flex flex-col gap-3 px-6 pb-8 pt-3">
        {toolbar}
        <WeekGrid
          key={offset}
          week={week}
          mode="edit"
          heads={heads}
          today={offset === 0 ? 2 : -1}
          readOnly={!editable}
          subLabel={timeOnly ? "Class" : "Sub-task"}
          groupHint={(g) => (isGeneral(g) ? (timeOnly ? "Pick a class for each line" : "If a work order exists for the work, log it there · comment required") : null)}
          onCell={onCell}
          addTask={editable ? addTask : undefined}
          lineActions={(_, gi, li) => lineMenu(gi, li)}
          footer={footer}
        />
        <div className="text-small text-muted">
          {editable
            ? "Typing a number saves it as a draft. Tab moves across, Enter moves down."
            : state === "Approved"
              ? "This week is approved and locked. A manager can reopen it with a reason."
              : "This week is submitted. Your approver can send it back if something needs fixing."}
        </div>
      </div>
      <WoPicker
        open={!!picker}
        look={look}
        me={persona.initials}
        sheet={onSheet}
        start={picker?.start}
        query={picker?.query}
        anchor={picker?.anchor}
        onPick={onPick}
        onClose={() => setPicker(null)}
      />
    </Page>
  );
}

// Re-mount per persona so the time-only sheet starts fresh. One screen per look of the Add work order picker.
const screen = (look: PickerLook) => function MyTimeScreen() {
  const p = usePersona();
  return <MyTime key={p.key} look={look} />;
};

export const timeOptions: ScreenOption[] = [
  { id: "A", label: "Search box", note: "Add work order button at the top opens a search box: pick the WO, then its task", Component: screen("dialog") },
  { id: "B", label: "Search field", note: "A search field at the top of the page; results drop down from it, then the tasks", Component: screen("dropdown") },
  { id: "C", label: "Two panes", note: "Add work order opens work orders on the left and their tasks on the right; one click adds the row", Component: screen("split") },
];
