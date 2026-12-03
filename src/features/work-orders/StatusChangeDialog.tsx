import { useState } from "react";
import type { WorkOrder } from "@/mock/data";
import { Button, Dialog, Field, Segmented, StatusPill, TextInput } from "@/ui";

type SkipAnswer = "date" | "didnot" | "unknown";

// Opens only when the move needs something (README §4, Bible §14). Same dialog from list, peek, WO page and phone.
export function StatusChangeDialog({ wo, onClose, onConfirm }: { wo: WorkOrder | null; onClose: () => void; onConfirm: (w: WorkOrder) => void }) {
  const [date, setDate] = useState("");
  const [skip, setSkip] = useState<SkipAnswer | "">("");
  const [skipDate, setSkipDate] = useState("");
  const [tried, setTried] = useState(false);
  if (!wo) return null;
  const short = wo.dialogField.replace("Actual ", "");
  const hasSkip = wo.status === "Deployed"; // sample: moving past Deployed skips "Locations approved by customer"
  const missing = !date || (hasSkip && !skip);
  const close = () => { setDate(""); setSkip(""); setSkipDate(""); setTried(false); onClose(); };
  return (
    <Dialog
      open
      onClose={close}
      title={`Move ${wo.wo} to ${wo.next}`}
      subtitle={
        <div className="flex items-center gap-2">
          <StatusPill status={wo.status} holder={wo.holder} />
          <span>→</span>
          <StatusPill status={wo.next} holder="Urban" />
        </div>
      }
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={() => { if (missing) setTried(true); else { onConfirm(wo); close(); } }}>Move</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label={wo.dialogField} required error={tried && !date ? "Needed to make this move." : undefined}>
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={tried && !date} autoFocus />
        </Field>
        <Field label="Date of move">
          <div className="flex h-control items-center rounded-input border border-line bg-canvas px-2.5 text-muted">
            {date ? `= ${short}` : `same as ${short}`}
          </div>
        </Field>
      </div>
      <Field label="Monitors required" asked className="w-[140px]">
        <TextInput defaultValue="3" />
      </Field>
      {hasSkip && (
        <div className="flex flex-col gap-2 rounded-input bg-canvas p-3">
          <b className="text-ink">1 skipped milestone needs an answer</b>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex-1 text-ink">Locations approved by customer</span>
            <Segmented
              size="sm"
              options={[{ key: "date", label: "Date…" }, { key: "didnot", label: "Did not happen" }, { key: "unknown", label: "Date unknown" }] as { key: SkipAnswer; label: string }[]}
              value={skip as SkipAnswer}
              onChange={setSkip}
            />
          </div>
          {skip === "date" && <TextInput type="date" value={skipDate} onChange={(e) => setSkipDate(e.target.value)} className="w-[180px]" />}
          {tried && !skip && <span className="text-small text-danger">Pick one. The date itself is optional.</span>}
        </div>
      )}
      <TextInput placeholder="Note (optional, goes to the feed)" />
    </Dialog>
  );
}
