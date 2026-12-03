import { useState, type ReactNode } from "react";
import { customerSite, FEED, findWO } from "@/mock/data";
import { Button, cx, StatusPill, TextInput, TypeTag, useToast, type Holder } from "@/ui";
import { PhoneCard, PhoneHeader, PhoneNextStep } from "./Frame";

const WO_ID = "E260390";

function Fold({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <PhoneCard className="gap-2 py-0">
      <button type="button" onClick={onToggle} className="flex min-h-11 items-center justify-between text-left">
        <b className="text-ink">{title}</b>
        <span aria-hidden>{open ? "▾" : "▸"}</span>
      </button>
      {open && <div className="flex flex-col gap-1.5 pb-3 text-small">{children}</div>}
    </PhoneCard>
  );
}

// The WO page on a phone: sections fold, and the status change opens as a bottom sheet (README §11).
export function WoSheet() {
  const toast = useToast();
  const wo = findWO(WO_ID)!;
  const [status, setStatus] = useState<{ name: string; holder: Holder; next: string }>({ name: wo.status, holder: wo.holder, next: wo.next });
  const [sheet, setSheet] = useState(true);
  const [date, setDate] = useState("");
  const [tried, setTried] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const toggle = (k: string) => setOpen((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  const field = wo.dialogField || "Date";

  const move = () => {
    if (!date) { setTried(true); return; }
    const before = status;
    setStatus({ name: status.next, holder: "Urban", next: "" });
    setSheet(false);
    setTried(false);
    setDate("");
    toast.show(`Moved ${wo.wo} to ${before.next}`, () => setStatus(before));
  };

  return (
    <>
      <PhoneHeader className="gap-1.5">
        <span className="text-small font-semibold text-brand">← Schedule</span>
        <div className="flex items-center gap-2">
          <b className="text-[18px] text-ink">{wo.wo}</b>
          <TypeTag type={wo.type} />
        </div>
        <span className="text-ink">{customerSite(wo)}</span>
      </PhoneHeader>

      <div className={cx("flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3", sheet && "opacity-50")}>
        <PhoneCard className="gap-2.5">
          <div className="flex items-center gap-2">
            <StatusPill status={status.name} holder={status.holder} />
            <span className="text-small text-muted">{status.name === wo.status ? `${wo.days} d` : "today"}</span>
          </div>
          {status.next && <PhoneNextStep label={status.next} onClick={() => setSheet(true)} />}
        </PhoneCard>
        <Fold title="Summary" open={open.includes("sum")} onToggle={() => toggle("sum")}>
          <span>Engineer Dev Patel · QC Beth Jordan</span>
          <span>Client due {wo.due}</span>
        </Fold>
        <Fold title="Field work" open={open.includes("field")} onToggle={() => toggle("field")}>
          <span>{wo.note}</span>
        </Fold>
        <Fold title="Notes · 4" open={open.includes("notes")} onToggle={() => toggle("notes")}>
          {FEED.filter((f) => !f.system).map((f) => (
            <span key={f.when}><b className="text-ink">{f.who}</b> · {f.text}</span>
          ))}
        </Fold>
      </div>

      {sheet && (
        <>
          <div onClick={() => setSheet(false)} className="absolute inset-x-0 bottom-0 top-10 bg-[color:var(--scrim)]" />
          <div
            role="dialog"
            aria-label={`Move ${wo.wo}`}
            className="absolute inset-x-0 bottom-0 flex flex-col gap-3.5 rounded-t-2xl bg-surface px-4 pb-[22px] pt-4 shadow-[0_-8px_30px_var(--scrim)]"
          >
            <span className="h-1 w-10 self-center rounded-[2px] bg-line-strong" />
            <b className="text-[17px] text-ink">Move to {status.next}</b>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={status.name} holder={status.holder} />
              <span>→</span>
              <StatusPill status={status.next} holder="Urban" />
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="label-caps">{field} <span className="text-ink">*</span></span>
              <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={tried && !date} className="!h-11 !px-3" />
              {tried && !date && <span className="text-small text-danger">Needed to make this move.</span>}
            </label>
            <TextInput placeholder="Note (optional)" aria-label="Note" className="!h-11 !px-3" />
            <Button variant="primary" onClick={move} className="!h-12 w-full !text-[15px]">Move</Button>
          </div>
        </>
      )}
    </>
  );
}
