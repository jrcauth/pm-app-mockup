import { useState } from "react";
import type { WorkOrder } from "@/mock/data";
import { useActions } from "@/app/actions";
import { Button, Dialog, Field, StatusPill, TextArea, holderTone, useToast, type Holder } from "@/ui";
import { statusGroups, waysOut } from "./data";
import { RoundChips } from "./NextSteps";
import { FloatingMenu, MenuDivider, MenuGroup, MenuOption } from "./FloatingMenu";

// StatusPill ▾ opens the grouped picker: Next, then by stage, then Put on hold and Cancel WO… (README component inventory).
// Anyone can move a job (D56). Every pick opens the status change box (D171); a jump ahead asks about the skipped milestones (D132).
export function StatusPicker({ w, size = "md" }: { w: WorkOrder; size?: "sm" | "md" }) {
  const toast = useToast();
  const { moveTo } = useActions();
  const [cancelling, setCancelling] = useState(false);
  const held = w.flag === "hold";
  return (
    <>
      <FloatingMenu
        width={280}
        trigger={(toggle) => (
          <span className="inline-flex min-w-0 max-w-full items-center gap-1">
            <StatusPill status={w.status} holder={w.holder} size={size} picker onClick={toggle} />
            <RoundChips w={w} />
          </span>
        )}
      >
        {(close) => (
          <>
            {w.next && !held && (
              <>
                <MenuGroup>Next</MenuGroup>
                {waysOut(w).map((x) => (
                  <MenuOption key={x.to + x.label} right={x.to} onClick={() => { close(); moveTo(w, x.to); }}>
                    <span className={x.back ? "text-slate" : "font-semibold text-brand"}>{x.back ? `↩ ${x.label}` : `${x.label} →`}</span>
                  </MenuOption>
                ))}
                <MenuDivider />
              </>
            )}
            {statusGroups(w).map((g) => (
              <div key={g.stage}>
                <MenuGroup>{g.stage}</MenuGroup>
                {g.statuses.map((s) => {
                  const current = s.status === w.status;
                  return (
                    <MenuOption
                      key={s.status}
                      checked={current}
                      disabled={current}
                      right={current ? "now" : undefined}
                      onClick={() => { close(); moveTo(w, s.status); }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <i className="h-[7px] w-[7px] flex-none rounded-full" style={{ background: holderDot(s.holder) }} />
                        {s.status}
                      </span>
                    </MenuOption>
                  );
                })}
              </div>
            ))}
            <MenuDivider />
            <MenuOption onClick={() => { close(); toast.show(held ? `Took ${w.wo} off hold` : `Put ${w.wo} on hold`); }}>
              {held ? "Take off hold" : "Put on hold"}
            </MenuOption>
            <MenuOption danger onClick={() => { close(); setCancelling(true); }}>Cancel WO…</MenuOption>
          </>
        )}
      </FloatingMenu>
      <CancelWODialog w={cancelling ? w : null} onClose={() => setCancelling(false)} />
    </>
  );
}

const holderDot = (h: Holder) => { const t = holderTone(h); return t.dot ?? t.fg; };

// Cancelling is the one move that asks first: it takes the job off every list. A reason is required.
export function CancelWODialog({ w, onClose }: { w: WorkOrder | null; onClose: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  if (!w) return null;
  const close = () => { setReason(""); setTried(false); onClose(); };
  return (
    <Dialog
      open
      onClose={close}
      title={`Cancel ${w.wo}`}
      subtitle={<span className="text-small text-muted">{w.customer} — {w.site}. It leaves every list; logged hours stay on it.</span>}
      footer={
        <>
          <Button variant="ghost" onClick={close}>Keep WO</Button>
          <Button variant="danger" onClick={() => { if (!reason.trim()) setTried(true); else { toast.show(`Cancelled ${w.wo}`); close(); } }}>Cancel WO</Button>
        </>
      }
    >
      <Field label="Reason" required error={tried && !reason.trim() ? "Say why it was cancelled." : undefined}>
        <TextArea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Customer dropped the site" autoFocus />
      </Field>
    </Dialog>
  );
}
