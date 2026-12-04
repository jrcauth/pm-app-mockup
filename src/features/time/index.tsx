import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import type { ScreenOption } from "@/app/mockup";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { Button, MenuItem, PageHeader, PaceBar, TimesheetPill, cx, fmtHours, useToast, type TimesheetState } from "@/ui";
import { MY_WEEK, REVIEW_WEEK, customerSite, findWO, type TimeGroup, type WorkOrder } from "@/mock/data";
import { WeekGrid, needsNote, type Cell } from "./WeekGrid";
import { WeekNav } from "./WeekNav";
import { FloatingMenu } from "./FloatingMenu";
import { WoPicker, type WoPick } from "./WoPicker";
import { GeneralPicker, type GeneralPick } from "./GeneralPicker";
import { TimeOffDialog } from "./TimeOffDialog";
import { GENERAL_CLASSES, taskKey } from "./tasks";
import {
  availableHours, blankHours, buckets, dayHeads, fromMock, insertGroup, isDayOff, isGeneral, newLineId, noDaysOff, weekRange,
  type Hours, type OffType, type Week, type WeekGroup, type WeekLine,
} from "./week";

// My time (README §6; C1–C8, N5, N60–N63; D177, D178). One cell is one entry: hours plus a note.
// Add work order and + General open search boxes; Time off is a row of whole days.

/** Operations logs everything as General, with a class (D120). Made-up sample hours. */
const OPS_WEEK: TimeGroup[] = [{ wo: "General", title: "", lines: [
  { task: "Office Field Support", sub: "Monitor Fleet Support (Field)", cls: "Permanent", hours: [6, 7, 3, "", "", "", ""],
    notes: ["Deployed 3 monitors at the north pad", "Swapped batteries, 2 sites", "Pickup at CS-1"] },
  { task: "Office Field Support", sub: "Monitor Fleet Support", cls: "32'", hours: [1.5, "", 2, "", "", "", ""], notes: ["Calibration checks", "", "Repaired a mic cable"] },
  { task: "Queue Meeting", sub: "", cls: "General", hours: [0.5, 0.5, 0.5, "", "", "", ""], notes: ["Morning call", "Morning call", "Morning call"] },
] }];
const OPS_LAST: TimeGroup[] = [{ wo: "General", title: "", lines: [
  { task: "Office Field Support", sub: "Monitor Fleet Support (Field)", cls: "Permanent", hours: [5, 6, 7.5, "Hol", "Hol", "", ""], note: "Field swaps" },
] }];

interface Sheet { week: Week; state: TimesheetState }
const sameLine = (a: Partial<WeekLine>, b: Partial<WeekLine>) =>
  a.task === b.task && a.sub === b.sub && a.cls === b.cls && a.customer === b.customer && a.site === b.site;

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
const kbd = "rounded-[4px] border border-line px-1.5 text-label font-normal tracking-normal text-muted";

interface WoPickerState { start?: WorkOrder | null; query?: string }
interface Sel { id: string; d: number }

function MyTime() {
  const persona = usePersona();
  const timeOnly = persona.key === "timeonly";
  const toast = useToast();
  const [offset, setOffset] = useState(0);
  const [sheets, setSheets] = useState<Record<number, Sheet>>(() => initialSheets(timeOnly));
  const [woPicker, setWoPicker] = useState<WoPickerState | null>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [offDlg, setOffDlg] = useState<{ day: number | null } | null>(null);
  const [lastCls, setLastCls] = useState(timeOnly ? "Permanent" : "Engineering");
  const [sel, setSel] = useState<Sel | null>(null);
  const [focusLine, setFocusLine] = useState<string | null>(null);
  const noteRef = useRef<HTMLInputElement>(null);

  const sheetAt = (o: number) => sheets[o] ?? emptySheet(timeOnly);
  const { week, state } = sheetAt(offset);
  const editable = state === "Draft" || state === "Sent back";
  const heads = dayHeads(offset);
  const b = buckets(week);
  const canAddWO = !timeOnly && editable;
  const todayIdx = offset === 0 ? 2 : 0;

  // The selected entry, found by line id so it survives rows being added above it.
  const find = (id: string) => {
    for (let gi = 0; gi < week.groups.length; gi++) {
      const li = week.groups[gi].lines.findIndex((l) => l.id === id);
      if (li >= 0) return { gi, li };
    }
    return null;
  };
  const selPos = sel ? find(sel.id) : null;
  const selCell: Cell | null = sel && selPos ? { ...selPos, d: sel.d } : null;

  // "+ Log time" in the top bar lands here with ?add=1; "/" opens Add work order from the page.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (!params.get("add")) return;
    if (canAddWO) setWoPicker({});
    else if (timeOnly && editable) setGenOpen(true);
    params.delete("add");
    setParams(params, { replace: true });
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!canAddWO) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "/" && !/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); setWoPicker({}); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [canAddWO]);

  const focusCell = (id: string, d: number) => {
    const el = document.querySelector<HTMLInputElement>(`[data-line="${id}"] [data-cell$="-${d}"] input`);
    if (el) { el.focus(); el.select(); }
  };
  // A new row puts the cursor in today's cell (or Monday on another week).
  useEffect(() => {
    if (!focusLine) return;
    focusCell(focusLine, todayIdx);
    setFocusLine(null);
  }, [focusLine, week]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = (next: Sheet) => setSheets((s) => ({ ...s, [offset]: next }));
  const setWeek = (fn: (w: Week) => Week) => setSheets((s) => {
    const cur = s[offset] ?? emptySheet(timeOnly);
    return { ...s, [offset]: { ...cur, week: fn(cur.week) } };
  });
  const withUndo = (text: string, prev: Sheet) => toast.show(text, () => put(prev));
  const patchLine = (gi: number, li: number, fn: (l: WeekLine) => WeekLine) => setWeek((w) => ({
    ...w,
    groups: w.groups.map((g, i) => (i !== gi ? g : { ...g, lines: g.lines.map((l, j) => (j !== li ? l : fn(l))) })),
  }));

  // ----- edits -----
  const onCell = (gi: number, li: number, d: number, v: Hours) => patchLine(gi, li, (l) => ({ ...l, hours: l.hours.map((h, k) => (k === d ? v : h)) }));
  const setNote = (c: Cell, text: string) => patchLine(c.gi, c.li, (l) => {
    const notes = [...(l.notes ?? blankHours().map(() => ""))];
    notes[c.d] = text;
    return { ...l, notes };
  });

  const addLine = (wo: string, task: string, sub: string, meta?: Omit<WeekGroup, "lines">, extra: Partial<WeekLine> = {}) => {
    const id = newLineId();
    setWeek((w) => {
      const line: WeekLine = { id, task, sub, hours: blankHours(), ...extra };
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

  const onPickWO = (p: WoPick) => {
    const prev = sheetAt(offset);
    setWoPicker(null);
    setFocusLine(addLine(p.wo.wo, p.task, p.sub, { wo: p.wo.wo, title: customerSite(p.wo), status: p.wo.status, holder: p.wo.holder }, { oos: p.oos }));
    withUndo(`Added ${p.wo.wo} · ${p.sub}${p.oos ? " · out of scope" : ""}`, prev);
  };
  const onPickGeneral = (p: GeneralPick) => {
    const prev = sheetAt(offset);
    setGenOpen(false);
    setLastCls(p.cls);
    setFocusLine(addLine("General", p.task, p.sub, undefined, { cls: p.cls, customer: p.customer, site: p.site }));
    withUndo(`Added General · ${p.sub || p.task}`, prev);
  };

  const removeLine = (gi: number, li: number) => {
    const prev = sheetAt(offset);
    const l = prev.week.groups[gi].lines[li];
    setWeek((w) => ({
      ...w,
      groups: w.groups
        .map((g, i) => (i !== gi ? g : { ...g, lines: g.lines.filter((_, j) => j !== li) }))
        .filter((g) => g.lines.length || isGeneral(g)),
    }));
    withUndo(`Deleted ${l.sub || l.task}`, prev);
  };

  // ----- time off -----
  const saveOff = (days: number[], type: OffType, note: string) => {
    const prev = sheetAt(offset);
    const clears = isDayOff(type);
    setWeek((w) => ({
      off: w.off.map((o, d) => (days.includes(d) ? type : o)),
      offNotes: (w.offNotes ?? blankHours().map(() => "")).map((n, d) => (days.includes(d) ? note : n)),
      groups: !clears ? w.groups : w.groups.map((g) => ({ ...g, lines: g.lines.map((l) => ({ ...l, hours: l.hours.map((h, d) => (days.includes(d) ? "" : h)) })) })),
    }));
    setOffDlg(null);
    withUndo(`${type} on ${days.map((d) => heads[d]).join(", ")}`, prev);
  };
  const removeOff = (day: number) => {
    const prev = sheetAt(offset);
    setWeek((w) => ({ ...w, off: w.off.map((o, d) => (d === day ? "" : o)) }));
    setOffDlg(null);
    withUndo(`Removed time off on ${heads[day]}`, prev);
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
        g.lines.push({ id: newLineId(), task: l.task, sub: l.sub, oos: l.oos, cls: l.cls, customer: l.customer, site: l.site, hours: blankHours() });
        n += 1;
      }
    }
    if (!n) { toast.show("Nothing new to copy from last week"); return; }
    put({ ...prev, week: { ...prev.week, groups } });
    withUndo(`Copied ${n} row${n > 1 ? "s" : ""} from last week`, prev);
  };

  // ----- notes: one per entry; required on General (N5) -----
  const missing: Sel[] = [];
  week.groups.forEach((g) => g.lines.forEach((l) => l.hours.forEach((_, d) => { if (needsNote(g, l, d) && !isDayOff(week.off[d])) missing.push({ id: l.id, d }); })));
  const showMissing = () => {
    if (!missing.length) return;
    setSel(missing[0]);
    setTimeout(() => noteRef.current?.focus(), 0);
  };

  const submit = () => {
    if (missing.length) {
      showMissing();
      toast.show(`Add a note to ${missing.length === 1 ? "the General entry" : `the ${missing.length} General entries`} marked in yellow, then submit`);
      return;
    }
    const prev = sheetAt(offset);
    put({ ...prev, state: "Submitted" });
    withUndo(`Submitted ${weekRange(offset)}`, prev);
  };

  // ----- rows -----
  const recentGeneral: [string, string][] = (() => {
    const seen = new Set<string>();
    const out: [string, string][] = [];
    for (const w of [week, sheetAt(offset - 1).week]) {
      for (const g of w.groups.filter(isGeneral)) {
        for (const l of g.lines) {
          const k = taskKey(l.task, l.sub);
          if (!seen.has(k)) { seen.add(k); out.push([l.task, l.sub]); }
        }
      }
    }
    return out;
  })();

  const addTask = (g: WeekGroup) => {
    if (isGeneral(g)) return <button onClick={() => setGenOpen(true)} className={`text-small ${linkBtn}`}>+ General row</button>;
    const w = findWO(g.wo);
    if (!w) return null;
    return <button onClick={() => setWoPicker({ start: w })} className={`text-small ${linkBtn}`}>+ Task</button>;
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
            {!isGeneral(g) && <MenuItem onClick={() => { patchLine(gi, li, (x) => ({ ...x, oos: !x.oos })); close(); }}>{l.oos ? "Mark in scope" : "Mark out of scope"}</MenuItem>}
            <MenuItem onClick={() => { close(); removeLine(gi, li); }}>Delete row</MenuItem>
          </>
        )}
      </FloatingMenu>
    );
  };

  const toolbar = editable && (
    <div className="flex flex-wrap items-center gap-2.5">
      {canAddWO && (
        <>
          <Button variant="primary" icon={<Plus size={16} strokeWidth={2.25} />} onClick={() => setWoPicker({})}>Add work order</Button>
          <span className="text-small text-muted">or press <kbd className={kbd}>/</kbd></span>
        </>
      )}
      <Button variant={timeOnly ? "primary" : "neutral"} icon={<Plus size={15} strokeWidth={2} />} onClick={() => setGenOpen(true)}>General</Button>
      <Button variant="neutral" icon={<Plus size={15} strokeWidth={2} />} onClick={() => setOffDlg({ day: null })}>Time off</Button>
      <span className="ml-auto flex items-center gap-3">
        {missing.length > 0 && (
          <button type="button" onClick={showMissing} className="rounded-full border border-[color:var(--wheat-border)] bg-wheat px-2.5 py-1 text-small text-ink hover:brightness-95">
            {missing.length} General {missing.length === 1 ? "entry needs" : "entries need"} a note · <b>Show</b>
          </button>
        )}
        <Button variant="ghost" onClick={copyLastWeek}>Copy last week's rows</Button>
      </span>
    </div>
  );

  const hasRows = week.groups.some((g) => g.lines.length);
  const footer = hasRows ? undefined : (
    <div className="border-b border-line px-3.5 py-6 text-center text-muted">
      {timeOnly ? "Nothing on this week yet. Add a General row, or copy last week's rows." : "Nothing on this week yet. Add a work order, or copy last week's rows."}
    </div>
  );

  // ----- the note bar: the selected entry's note, always in view at the bottom of the page -----
  const selLine = selCell ? week.groups[selCell.gi].lines[selCell.li] : null;
  const selGroup = selCell ? week.groups[selCell.gi] : null;
  const selNote = selLine?.notes?.[selCell!.d] ?? "";
  const noteBar = editable && (
    <div data-notebar className="sticky bottom-0 z-10 -mx-6 border-t border-line bg-surface px-6 py-2.5 shadow-[0_-6px_16px_rgba(27,27,29,.06)]">
      {selCell && selLine && selGroup ? (
        <div className="flex items-center gap-3">
          <span className="flex min-w-0 max-w-[45%] flex-none items-baseline gap-1.5 text-small">
            <b className="flex-none text-ink">{heads[selCell.d]}</b>
            <span className="flex-none text-muted">·</span>
            <b className="flex-none text-ink">{isGeneral(selGroup) ? "General" : selGroup.wo}</b>
            <span className="ellipsis text-ink">{selLine.sub || selLine.task}</span>
            <span className="flex-none text-muted">· {fmtHours(selLine.hours[selCell.d]) || "0"} h</span>
          </span>
          <input
            ref={noteRef}
            value={selNote}
            maxLength={500}
            onChange={(e) => setNote(selCell, e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); focusCell(selLine.id, selCell.d); } }}
            placeholder={isGeneral(selGroup) ? "Note (required on General): what was this time for?" : "Note: what did you work on? A few words that will help later"}
            className={cx(
              "h-control min-w-0 flex-1 rounded-input border bg-surface px-3 text-ink placeholder:text-muted focus:border-[1.5px] focus:border-brand focus:outline-none",
              needsNote(selGroup, selLine, selCell.d) ? "border-[color:var(--wheat-border)] bg-wheat" : "border-line",
            )}
          />
          <span className="flex-none text-small text-muted"><kbd className={kbd}>Enter</kbd> back to the hours</span>
        </div>
      ) : (
        <span className="text-small text-muted">Click an entry to add its note, or just start typing words in an hour cell. Every entry can have a note; General entries need one.</span>
      )}
    </div>
  );

  return (
    <Page>
      <PageHeader
        title="My time"
        meta={
          <span className="inline-flex items-center gap-2.5">
            <WeekNav labelClass="text-body" label={weekRange(offset)} onPrev={() => { setSel(null); setOffset((o) => o - 1); }} onNext={() => { setSel(null); setOffset((o) => o + 1); }} />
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
      <div className="flex flex-col gap-3 px-6 pt-3">
        {toolbar}
        <WeekGrid
          key={offset}
          week={week}
          mode="edit"
          heads={heads}
          today={offset === 0 ? 2 : -1}
          readOnly={!editable}
          groupHint={(g) => (isGeneral(g) ? "Only for work with no work order · every entry needs a note" : null)}
          onCell={onCell}
          addTask={editable ? addTask : undefined}
          lineActions={(_, gi, li) => lineMenu(gi, li)}
          footer={footer}
          selected={selCell}
          onSelect={(c) => setSel({ id: week.groups[c.gi].lines[c.li].id, d: c.d })}
          onNoteKey={(c, key) => {
            const l = week.groups[c.gi].lines[c.li];
            const cur = l.notes?.[c.d] ?? "";
            // Render the note box now and move focus at once, so the next keys land in it.
            flushSync(() => { setSel({ id: l.id, d: c.d }); setNote(c, cur ? `${cur} ${key}` : key); });
            const el = noteRef.current;
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          }}
          onOffClick={(d) => setOffDlg({ day: d })}
        />
        <div className="pb-4 text-small text-muted">
          {editable
            ? "Typing a number saves it as a draft. Tab moves across, Enter moves down. Start typing words in a cell to write its note."
            : state === "Approved"
              ? "This week is approved and locked. A manager can reopen it with a reason. Hover an entry to see its note."
              : "This week is submitted. Your approver can send it back if something needs fixing. Hover an entry to see its note."}
        </div>
        {noteBar}
      </div>

      <WoPicker
        open={!!woPicker}
        me={persona.initials}
        sheet={Object.fromEntries(week.groups.filter((g) => !isGeneral(g)).map((g) => [g.wo, new Set(g.lines.map((l) => taskKey(l.task, l.sub)))]))}
        start={woPicker?.start}
        query={woPicker?.query}
        onPick={onPickWO}
        onClose={() => setWoPicker(null)}
      />
      <GeneralPicker
        open={genOpen}
        recent={recentGeneral}
        defaultCls={lastCls}
        classes={GENERAL_CLASSES}
        onPick={onPickGeneral}
        onLogOnWO={(w) => { setGenOpen(false); if (!timeOnly) setWoPicker({ start: w }); }}
        onClose={() => setGenOpen(false)}
      />
      <TimeOffDialog
        open={!!offDlg}
        heads={heads}
        off={week.off}
        offNotes={week.offNotes}
        day={offDlg?.day}
        onSave={saveOff}
        onRemove={removeOff}
        onClose={() => setOffDlg(null)}
      />
    </Page>
  );
}

// Re-mount per persona so the time-only sheet starts fresh.
function MyTimeScreen() {
  const p = usePersona();
  return <MyTime key={p.key} />;
}

export const timeOptions: ScreenOption[] = [
  { id: "A", label: "Search box", note: "Picked 12/4 (D178): Add work order and General open a search box; a note on every entry", Component: MyTimeScreen },
];
