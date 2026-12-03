import { createContext, useContext, useState, type ReactNode } from "react";
import type { WorkOrder } from "@/mock/data";
import { useToast } from "@/ui";
import { StatusChangeDialog } from "@/features/work-orders/StatusChangeDialog";
import { NewWorkOrderDialog } from "@/features/work-orders/NewWorkOrderDialog";

// App-wide actions any screen can call: move a WO to its next status, open New WO.
// A move is one click + Undo toast unless something is needed, then the dialog opens (D56, N50, N51, N71).
interface Actions {
  moveNext: (w: WorkOrder) => void;
  openNewWO: () => void;
}
const ActionsCtx = createContext<Actions>({ moveNext: () => {}, openNewWO: () => {} });
export const useActions = () => useContext(ActionsCtx);

export function ActionsProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [moving, setMoving] = useState<WorkOrder | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const moveNext = (w: WorkOrder) => {
    if (!w.next) return;
    if (w.dialogField) setMoving(w);
    else toast.show(`Moved ${w.wo} to ${w.next}`);
  };
  return (
    <ActionsCtx.Provider value={{ moveNext, openNewWO: () => setNewOpen(true) }}>
      {children}
      <StatusChangeDialog
        wo={moving}
        onClose={() => setMoving(null)}
        onConfirm={(w) => { setMoving(null); toast.show(`Moved ${w.wo} to ${w.next}`); }}
      />
      <NewWorkOrderDialog open={newOpen} onClose={() => setNewOpen(false)} onCreate={(id, another) => { if (!another) setNewOpen(false); toast.show(`Created ${id} · in Unassigned`); }} />
    </ActionsCtx.Provider>
  );
}
