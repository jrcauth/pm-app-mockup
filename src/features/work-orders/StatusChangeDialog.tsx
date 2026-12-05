import { useEffect, useState, type KeyboardEvent } from "react";
import type { WorkOrder } from "@/mock/data";
import { Button, Dialog, Field, StatusPill, TextInput, cx } from "@/ui";
import { ENGINEERS, PEOPLE_QC, holderOf, loopOf, milestoneOf, moveKind, neededFor, sentBackBy, skippedBetween } from "@/features/work-order/data";

export interface MoveResult { to: string; eng: string; qc: string; date: string; note: string }

const TODAY_ISO = "2026-12-02"; // the mock-up's "today"
/** D115: deploy and pickup dates are the days it happened, typed by hand, never assumed from the click. */
const TYPED_DATE: Record<string, string> = { Deployed: "Actual deploy date", "Waiting for Processing": "Actual pickup date" };

// Every status change opens this box (D171): the milestone date (today, change it to backdate), the engineer
// (who has it now; change it at a handoff), the QC reviewer when it goes to QC, and an answer for every milestone
// jumped over (a date or N/A, D172), and any missing field this move needs (D114). Everything is pre-filled; Enter moves.
export function StatusChangeDialog({ wo, to, onClose, onConfirm }: {
  wo: WorkOrder | null;
  to: string;
  onClose: () => void;
  onConfirm: (w: WorkOrder, r: MoveResult) => void;
}) {
  const typed = TYPED_DATE[to];
  const [date, setDate] = useState("");
  const [eng, setEng] = useState("");
  const [qc, setQc] = useState("");
  // A skipped milestone is answered with its date or N/A (it did not happen on this job) (D172).
  const [skips, setSkips] = useState<Record<string, { na?: boolean; d?: string }>>({});
  const [fields, setFields] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!wo) return;
    setDate(typed ? "" : TODAY_ISO);
    setEng(wo.eng);
    setQc(wo.qc);
    setSkips({});
    setFields({});
    setTried(false);
    setNote("");
  }, [wo, to, typed]);
  if (!wo) return null;

  const toQC = holderOf(to) === "QC";
  const skipped = skippedBetween(wo, to);
  const needed = neededFor(wo, to);
  const future = date > TODAY_ISO;
  const errors = {
    date: !date ? "Needed to make this move." : future ? "Can't be in the future." : "",
    eng: !eng ? "Who has it now? Pick the engineer." : "",
    qc: toQC && !qc ? "Who reviews it?" : "",
    skips: skipped.some((s) => !skips[s.status]?.na && !skips[s.status]?.d),
    fields: needed.some((m) => !fields[m.field]?.trim()),
  };
  const ok = !errors.date && !errors.eng && !errors.qc && !errors.skips && !errors.fields;
  const allNA = () => setSkips(Object.fromEntries(skipped.map((s) => [s.status, { na: true }])));
  const confirm = () => { if (ok) onConfirm(wo, { to, eng, qc, date, note }); else setTried(true); };
  // N83: a move back says who sent it and which round it starts; a clean QC pass says what it stamps (D191).
  const kind = moveKind(wo, to);
  const by = sentBackBy(wo);
  const nextQc = (wo.qcRound ?? 1) + 1;
  const backText =
    by === "QC" ? `Sent back by QC. The next review is ${loopOf(to)} QC round ${nextQc}.`
    : by ? `Sent back by the customer: customer round ${(wo.custRound ?? 1) + 1}.`
    : holderOf(to) === "QC" ? `Back to QC: ${loopOf(to)} QC round ${nextQc}.`
    : "Moving back to an earlier status.";
  const edits = kind === "pass" ? `${loopOf(wo.status)} Edits` : "";
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !["TEXTAREA", "BUTTON", "SELECT"].includes((e.target as HTMLElement).tagName)) { e.preventDefault(); confirm(); }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      width={500}
      title={`Move ${wo.wo} to ${to}`}
      subtitle={
        <div className="flex items-center gap-2">
          <StatusPill status={wo.status} holder={wo.holder} />
          <span>→</span>
          <StatusPill status={to} holder={holderOf(to)} />
        </div>
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={confirm}>Move</Button>
        </>
      }
    >
      <div onKeyDown={onKey} className="flex flex-col gap-3.5">
        {kind === "back" && (
          <div className="rounded-input border border-wheat-line bg-wheat px-3 py-2 text-small text-body">
            <b className="text-ink">{backText}</b> Milestones keep their first dates.
          </div>
        )}
        {kind === "pass" && (
          <div className="rounded-input bg-canvas px-3 py-2 text-small text-body">
            <b className="text-ink">Passed with no edits.</b> Skips {edits}; “{milestoneOf(edits)}” is stamped with this date.
          </div>
        )}
        <Field
          label={typed ?? milestoneOf(to)}
          required
          error={tried ? errors.date || undefined : future ? errors.date : undefined}
        >
          <div className="w-[180px]"><TextInput type="date" value={date} max={TODAY_ISO} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } }} onChange={(e) => setDate(e.target.value)} invalid={(tried && !date) || future} autoFocus={!!typed} /></div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Engineer"
            required
            error={tried ? errors.eng || undefined : undefined}
          >
            <PersonSelect value={eng} onChange={setEng} people={ENGINEERS} invalid={tried && !eng} autoFocus={!typed && !wo.eng} />
          </Field>
          {toQC && (
            <Field label="QC reviewer" required error={tried ? errors.qc || undefined : undefined}>
              <PersonSelect value={qc} onChange={setQc} people={PEOPLE_QC} invalid={tried && !qc} />
            </Field>
          )}
        </div>

        {needed.map((m) => (
          <Field key={m.field} label={m.field} required error={tried && !fields[m.field]?.trim() ? `Needed by ${m.neededBy}.` : undefined} >
            <TextInput value={fields[m.field] ?? ""} onChange={(e) => setFields((f) => ({ ...f, [m.field]: e.target.value }))} invalid={tried && !fields[m.field]?.trim()} />
          </Field>
        ))}

        {skipped.length > 0 && (
          <div className="flex flex-col gap-2 rounded-input bg-canvas p-3">
            <div className="flex items-center gap-2">
              <b className="flex-1 text-ink">{skipped.length === 1 ? "1 skipped milestone" : `${skipped.length} skipped milestones`}</b>
              {skipped.length > 1 && <button onClick={allNA} className="text-small font-semibold text-brand hover:text-brand-dark">All N/A</button>}
            </div>
            {skipped.map((s) => {
              const v = skips[s.status] ?? {};
              const bad = tried && !v.na && !v.d;
              const set = (next: { na?: boolean; d?: string }) => setSkips((x) => ({ ...x, [s.status]: next }));
              return (
                <div key={s.status} className="flex items-center gap-2 border-t border-line pt-2 first-of-type:border-0">
                  <span className={cx("min-w-0 flex-1", bad ? "font-semibold text-danger" : v.na ? "text-muted line-through" : "text-ink")}>{s.milestone}</span>
                  <div className="w-[160px] flex-none">
                  <TextInput
                    type="date"
                    value={v.d ?? ""}
                    max={TODAY_ISO}
                    disabled={v.na}
                    aria-label={`${s.milestone} date`}
                    onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* older browsers: the field still takes typing */ } }}
                    onChange={(e) => set({ d: e.target.value })}
                    invalid={bad}
                    className="disabled:opacity-40"
                  />
                  </div>
                  <button
                    onClick={() => set(v.na ? {} : { na: true })}
                    aria-pressed={!!v.na}
                    className={cx(
                      "h-control flex-none rounded-input border px-3 text-small font-semibold",
                      v.na ? "border-ink bg-ink text-white" : bad ? "border-danger text-danger" : "border-line-strong text-slate hover:border-ink",
                    )}
                  >
                    N/A
                  </button>
                </div>
              );
            })}
            {tried && errors.skips && <span className="text-small text-danger">Pick a date or N/A for each.</span>}
          </div>
        )}

        <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === "back" ? "What needs changing? (optional, goes to the feed)" : "Note (optional, goes to the feed)"} />
      </div>
    </Dialog>
  );
}

function PersonSelect({ value, onChange, people, invalid, autoFocus }: {
  value: string;
  onChange: (v: string) => void;
  people: { initials: string; name: string }[];
  invalid?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <select
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      className={cx(
        "h-control w-full rounded-input border bg-surface px-2 text-body focus:border-[1.5px] focus:border-brand focus:outline-none",
        value ? "text-ink" : "text-muted",
        invalid ? "border-danger" : "border-line-strong",
      )}
    >
      <option value="">Pick…</option>
      {people.map((p) => <option key={p.initials} value={p.initials}>{p.name}</option>)}
    </select>
  );
}
