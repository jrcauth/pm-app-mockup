import { useEffect, useState, type KeyboardEvent } from "react";
import type { WorkOrder } from "@/mock/data";
import { Button, Dialog, Field, Segmented, StatusPill, TextInput, cx } from "@/ui";
import { ENGINEERS, PEOPLE_QC, holderOf, milestoneOf, neededFor, personName, skippedBetween } from "@/features/work-order/data";

type SkipAnswer = "date" | "didnot" | "unknown";
export interface MoveResult { to: string; eng: string; qc: string; date: string }

const TODAY_ISO = "2026-12-02"; // the mock-up's "today"
/** D115: deploy and pickup dates are the days it happened, typed by hand, never assumed from the click. */
const TYPED_DATE: Record<string, string> = { Deployed: "Actual deploy date", "Waiting for Processing": "Actual pickup date" };

// Every status change opens this box (D171): the milestone date (today, change it to backdate), the engineer
// (who has it now; change it at a handoff), the QC reviewer when it goes to QC, and an answer for every milestone
// jumped over (D132), and any missing field this move needs (D114). Everything is pre-filled, so a normal move is the click plus Enter.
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
  const [skips, setSkips] = useState<Record<string, { a?: SkipAnswer; d?: string }>>({});
  const [fields, setFields] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!wo) return;
    setDate(typed ? "" : TODAY_ISO);
    setEng(wo.eng);
    setQc(wo.qc);
    setSkips({});
    setFields({});
    setTried(false);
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
    skips: skipped.some((s) => !skips[s.status]?.a),
    fields: needed.some((m) => !fields[m.field]?.trim()),
  };
  const ok = !errors.date && !errors.eng && !errors.qc && !errors.skips && !errors.fields;
  const allSkips = (a: SkipAnswer) => setSkips(Object.fromEntries(skipped.map((s) => [s.status, { a }])));
  const confirm = () => { if (ok) onConfirm(wo, { to, eng, qc, date }); else setTried(true); };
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
          <span className="mr-auto self-center text-small text-muted">Enter to move</span>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={confirm}>Move</Button>
        </>
      }
    >
      <div onKeyDown={onKey} className="flex flex-col gap-3.5">
        <Field
          label={typed ?? milestoneOf(to)}
          required
          error={tried ? errors.date || undefined : future ? errors.date : undefined}
          hint={typed ? "The day it happened, not the day you click (D115)." : date && date !== TODAY_ISO && !future ? "Backdated. Saved as backdated in the milestone record." : "Today. Change it if it happened earlier."}
        >
          <TextInput type="date" value={date} max={TODAY_ISO} onChange={(e) => setDate(e.target.value)} invalid={(tried && !date) || future} autoFocus={!!typed} className="w-[180px]" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Engineer"
            required
            error={tried ? errors.eng || undefined : undefined}
            hint={!eng ? undefined : eng !== wo.eng ? (wo.eng ? `Hands off from ${personName(wo.eng)}.` : "Assigns it.") : "Change it if someone else picks this up."}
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
          <Field key={m.field} label={m.field} required error={tried && !fields[m.field]?.trim() ? `Needed by ${m.neededBy}.` : undefined} hint={`Still missing. ${m.neededBy} needs it.`}>
            <TextInput value={fields[m.field] ?? ""} onChange={(e) => setFields((f) => ({ ...f, [m.field]: e.target.value }))} invalid={tried && !fields[m.field]?.trim()} />
          </Field>
        ))}

        {skipped.length > 0 && (
          <div className="flex flex-col gap-2 rounded-input bg-canvas p-3">
            <div className="flex flex-wrap items-center gap-2">
              <b className="flex-1 text-ink">{skipped.length === 1 ? "1 skipped milestone needs an answer" : `${skipped.length} skipped milestones need an answer`}</b>
              {skipped.length > 1 && (
                <span className="flex items-center gap-2 text-small">
                  <span className="text-muted">All:</span>
                  <button onClick={() => allSkips("didnot")} className="font-semibold text-brand hover:text-brand-dark">Didn't happen</button>
                  <button onClick={() => allSkips("unknown")} className="font-semibold text-brand hover:text-brand-dark">Date unknown</button>
                </span>
              )}
            </div>
            <span className="text-small text-muted">Moving straight to {to} jumps over these. A date if you know it; otherwise say so (D132).</span>
            {skipped.map((s) => {
              const v = skips[s.status] ?? {};
              const set = (patch: { a?: SkipAnswer; d?: string }) => setSkips((x) => ({ ...x, [s.status]: { ...x[s.status], ...patch } }));
              return (
                <div key={s.status} className="flex flex-col gap-1.5 border-t border-line pt-2 first-of-type:border-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cx("flex-1", tried && !v.a ? "font-semibold text-danger" : "text-ink")}>{s.milestone}</span>
                    <Segmented
                      size="sm"
                      options={[{ key: "date", label: "Date…" }, { key: "didnot", label: "Didn't happen" }, { key: "unknown", label: "Date unknown" }] as { key: SkipAnswer; label: string }[]}
                      value={v.a as SkipAnswer}
                      onChange={(a) => set({ a })}
                    />
                  </div>
                  {v.a === "date" && <TextInput type="date" value={v.d ?? ""} max={TODAY_ISO} onChange={(e) => set({ d: e.target.value })} className="w-[180px]" />}
                </div>
              );
            })}
            {tried && errors.skips && <span className="text-small text-danger">Answer each one. The date itself is optional.</span>}
          </div>
        )}

        <TextInput placeholder="Note (optional, goes to the feed)" />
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
