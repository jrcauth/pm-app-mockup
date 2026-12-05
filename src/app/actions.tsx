import { createContext, useContext, useState, type ReactNode } from "react";
import type { WorkOrder } from "@/mock/data";
import { useToast } from "@/ui";
import { StatusChangeDialog } from "@/features/work-orders/StatusChangeDialog";
import { NewWorkOrderDialog } from "@/features/work-orders/NewWorkOrderDialog";
import { applyMove, moveKind, personName, sentBackBy, targetOf } from "@/features/work-order/data";
import { patchWO } from "@/features/work-order/store";

// App-wide actions any screen can call: move a WO (next step, or any status from the picker), open New WO.
// Every move opens the status change box (D171); confirming updates the job, with Undo.
interface Actions {
  moveNext: (w: WorkOrder) => void;
  moveTo: (w: WorkOrder, status: string) => void;
  openNewWO: () => void;
}
const ActionsCtx = createContext<Actions>({ moveNext: () => {}, moveTo: () => {}, openNewWO: () => {} });
export const useActions = () => useContext(ActionsCtx);

export function ActionsProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [moving, setMoving] = useState<{ w: WorkOrder; to: string } | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const moveTo = (w: WorkOrder, to: string) => setMoving({ w, to });
  const moveNext = (w: WorkOrder) => { if (w.next) moveTo(w, targetOf(w, w.next)); };
  return (
    <ActionsCtx.Provider value={{ moveNext, moveTo, openNewWO: () => setNewOpen(true) }}>
      {children}
      <StatusChangeDialog
        wo={moving?.w ?? null}
        to={moving?.to ?? ""}
        onClose={() => setMoving(null)}
        onConfirm={(w, r) => {
          setMoving(null);
          const back = moveKind(w, r.to) === "back";
          const by = sentBackBy(w);
          const undo = patchWO(w.wo, { ...applyMove(w, r.to, r.eng, r.qc), ...(r.note ? { note: r.note } : {}) });
          const handoff = r.eng !== w.eng ? ` · now with ${personName(r.eng)}` : "";
          toast.show(back ? `Sent ${w.wo} back to ${r.to}${by ? ` (${by})` : ""}${handoff}` : `Moved ${w.wo} to ${r.to}${handoff}`, undo);
        }}
      />
      <NewWorkOrderDialog open={newOpen} onClose={() => setNewOpen(false)} onCreate={(id, another) => { if (!another) setNewOpen(false); toast.show(`Created ${id} · in Unassigned`); }} />
    </ActionsCtx.Provider>
  );
}
