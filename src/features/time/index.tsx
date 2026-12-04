import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import type { ScreenOption } from "@/app/mockup";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { Button, MenuItem, PageHeader, PaceBar, TimesheetPill, useToast, type TimesheetState } from "@/ui";
import { MY_WEEK, REVIEW_WEEK, customerSite, findWO, type TimeGroup, type WorkOrder } from "@/mock/data";
import { WeekGrid, needsNote, type Cell } from "./WeekGrid";
import { WeekNav } from "./WeekNav";
import { FloatingMenu } from "./FloatingMenu";
import { WoPicker, type WoPick } from "./WoPicker";
import { GeneralPicker, type GeneralPick } from "./GeneralPicker";
import { TimeOffDialog } from "./TimeOffDialog";
import { EntryDialog, NotePopover, NoteUnderRow, type EntryInfo } from "./NoteEditors";
import { GENERAL_CLASSES, taskKey } from "./tasks";
import {
  availableHours, blankHours, buckets, dayHeads, fromMock, insertGroup, isDayOff, isGeneral, newLineId, noDaysOff, weekRange,
  type Hours, type OffType, type Week, type WeekGroup, type WeekLine,
} from "./week";

// My time (README §6; C1–C8, N5, N60–N63; D177, D183). One cell is one entry: hours plus a note.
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

/** How an entry's note is written: A pop-up by the cell, B an entry box per cell, C a line under the row. */
type NoteLook = "popup" | "box" | "under";
interface Editing { id: string; d: number; prev: Hours; fresh: boolean; key?: string }

function MyTime({ look }: { look: NoteLook }) {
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
  const [editing, setEditing] = useState<Editing | null>(null);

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

  // ----- notes: optional on WO time, required on General (C1, N5) -----
  const infoFor = (id: string, d: number) => {
    const pos = find(id);
    if (!pos) return null;
    const g = week.groups[pos.gi];
    const l = g.lines[pos.li];
    const info: EntryInfo = {
      day: heads[d], where: isGeneral(g) ? "General" : g.wo, what: l.sub || l.task, hours: l.hours[d], note: l.notes?.[d] ?? "", required: isGeneral(g),
    };
    return { info, cell: { ...pos, d } as Cell, title: isGeneral(g) ? "General" : `${g.wo} · ${g.title}`, line: l };
  };
  const focusUnder = () => {
    const el = noteRef.current;
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  };
  /** Open the note for an entry: the pop-up or the entry box, or (C) the line under the row. */
  const openNote = (c: Cell, key?: string) => {
    const l = week.groups[c.gi].lines[c.li];
    if (look === "under") {
      const cur = l.notes?.[c.d] ?? "";
      flushSync(() => { setSel({ id: l.id, d: c.d }); if (key) setNote(c, cur ? `${cur} ${key}` : key); });
      focusUnder();
      return;
    }
    setEditing({ id: l.id, d: c.d, prev: l.hours[c.d], fresh: false, key });
  };
  /** Hours typed in a cell. Clearing the hours clears the note; new hours with no note open the pop-up (A). */
  const onCellTyped = (gi: number, li: number, d: number, v: Hours) => {
    const l = week.groups[gi].lines[li];
    const prevH = l.hours[d];
    onCell(gi, li, d, v);
    if (v === "") { if (l.notes?.[d]) setNote({ gi, li, d }, ""); return; }
    if (look === "popup" && v !== prevH && !l.notes?.[d]?.trim()) setEditing({ id: l.id, d, prev: prevH, fresh: true });
  };

  const missing: Sel[] = [];
  week.groups.forEach((g) => g.lines.forEach((l) => l.hours.forEach((_, d) => { if (needsNote(g, l, d) && !isDayOff(week.off[d])) missing.push({ id: l.id, d }); })));
  const showMissing = () => {
    const m = missing[0];
    const pos = m && find(m.id);
    if (pos) openNote({ ...pos, d: m.d });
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

  // ----- the open note editor -----
  const ed = editing ? infoFor(editing.id, editing.d) : null;
  const nextDay = (d: number, step: -1 | 1) => {
    for (let x = d + step; x >= 0 && x < 7; x += step) if (!isDayOff(week.off[x])) return x;
    return -1;
  };
  const closeTo = (id: string, d: number) => { setEditing(null); setTimeout(() => focusCell(id, d), 0); };
  const editors = ed && editing && (look === "popup" ? (
    <NotePopover
      key={`${editing.id}-${editing.d}`}
      cellSelector={`[data-line="${editing.id}"] [data-cell$="-${editing.d}"]`}
      info={ed.info}
      initial={editing.key ? `${ed.info.note ? `${ed.info.note} ` : ""}${editing.key}` : ed.info.note}
      onSave={(t) => { setNote(ed.cell, t); const n = nextDay(editing.d, 1); closeTo(editing.id, n >= 0 ? n : editing.d); }}
      onCancel={() => {
        // A General entry can't keep hours without a note: Esc on fresh hours takes them back off.
        if (editing.fresh && ed.info.required) onCell(ed.cell.gi, ed.cell.li, ed.cell.d, editing.prev);
        closeTo(editing.id, editing.d);
      }}
    />
  ) : look === "box" ? (
    <EntryDialog
      open
      info={ed.info}
      title={ed.title}
      startKey={editing.key}
      canPrev={nextDay(editing.d, -1) >= 0}
      canNext={nextDay(editing.d, 1) >= 0}
      onSave={(h, note, step) => {
        onCell(ed.cell.gi, ed.cell.li, ed.cell.d, h);
        setNote(ed.cell, h === "" ? "" : note);
        if (step) setEditing({ id: editing.id, d: nextDay(editing.d, step), prev: "", fresh: false });
        else closeTo(editing.id, editing.d);
      }}
      onClose={() => closeTo(editing.id, editing.d)}
    />
  ) : null);

  const under = look === "under" && editable
    ? (l: WeekLine) => {
        if (!sel || sel.id !== l.id) return null;
        const x = infoFor(sel.id, sel.d);
        if (!x || isDayOff(week.off[sel.d])) return null;
        return <NoteUnderRow info={x.info} inputRef={noteRef} onChange={(t) => setNote(x.cell, t)} onDone={() => focusCell(sel.id, sel.d)} />;
      }
    : undefined;

  const hint = {
    popup: "Type hours and a note box opens beside the cell: Enter saves the note, or skips it on WO time. Double-click a cell, or type words in it, to change its note.",
    box: "Click a cell (or type a number in it) to open the entry: hours, quick buttons and the note. ‹ › in the box move to the next day.",
    under: "Click a cell and its note opens under the row. Type hours, then words, and the words go into the note. Enter goes back to the hours.",
  }[look];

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
          groupHint={(g) => (isGeneral(g) ? "Only for work with no work order · a note is required" : null)}
          onCell={onCellTyped}
          addTask={editable ? addTask : undefined}
          lineActions={(_, gi, li) => lineMenu(gi, li)}
          footer={footer}
          selected={look === "under" ? selCell : null}
          onSelect={(c) => setSel({ id: week.groups[c.gi].lines[c.li].id, d: c.d })}
          onNoteKey={look === "box" ? undefined : (c, key) => openNote(c, key)}
          cellMode={look === "box" ? "button" : "type"}
          onCellOpen={(c, key) => openNote(c, key)}
          afterLine={under}
          onOffClick={(d) => setOffDlg({ day: d })}
        />
        <div className="pb-4 text-small text-muted">
          {editable
            ? `${hint} Notes are optional on WO time and required on General.`
            : state === "Approved"
              ? "This week is approved and locked. A manager can reopen it with a reason. Hover an entry to see its note."
              : "This week is submitted. Your approver can send it back if something needs fixing. Hover an entry to see its note."}
        </div>
      </div>
      {editors}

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

// Re-mount per persona so the time-only sheet starts fresh. One screen per way of writing notes (under review).
const screen = (look: NoteLook) => function MyTimeScreen() {
  const p = usePersona();
  return <MyTime key={p.key} look={look} />;
};

export const timeOptions: ScreenOption[] = [
  { id: "A", label: "Note pop-up", note: "Type hours and a small note box pops up beside the cell; Enter skips it on WO time", Component: screen("popup") },
  { id: "B", label: "Entry box", note: "Click a cell: a box with hours, quick buttons and the note, like the old tracker; ‹ › for the next day", Component: screen("box") },
  { id: "C", label: "Note under row", note: "Click a cell and its note opens on a line right under that row", Component: screen("under") },
];
