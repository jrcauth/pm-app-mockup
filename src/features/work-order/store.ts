// Mock-up state shared by the Schedule, the peek panel and the WO page: inline edits (assign), notes added
// in this session, and a dragged priority order. Lives in memory only; a reload resets it.
import { useSyncExternalStore } from "react";
import { WORK_ORDERS, type WorkOrder, isDone } from "@/mock/data";
import type { Note } from "./data";

interface State {
  overrides: Record<string, Partial<WorkOrder> | undefined>;
  notes: Record<string, Note[] | undefined>;
  /** WO numbers in dragged priority order; null = the order from the data. */
  order: string[] | null;
}

let state: State = { overrides: {}, notes: {}, order: null };
const listeners = new Set<() => void>();
const set = (next: State) => { state = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const snapshot = () => state;
export const useWOState = () => useSyncExternalStore(subscribe, snapshot, snapshot);

/** Patch a WO; returns an undo function. */
export function patchWO(wo: string, patch: Partial<WorkOrder>) {
  const prev = state.overrides[wo];
  set({ ...state, overrides: { ...state.overrides, [wo]: { ...prev, ...patch } } });
  return () => set({ ...state, overrides: { ...state.overrides, [wo]: prev } });
}

export function addNote(wo: string, note: Note) {
  set({ ...state, notes: { ...state.notes, [wo]: [note, ...(state.notes[wo] ?? [])] } });
}

/** Set the priority order; returns an undo function. */
export function setOrder(order: string[]) {
  const prev = state.order;
  set({ ...state, order });
  return () => set({ ...state, order: prev });
}

export type RankedWO = WorkOrder & { priority: string };

/** Work orders with this session's edits applied. */
export function useWorkOrders(): WorkOrder[] {
  const s = useWOState();
  return WORK_ORDERS.map((w) => ({ ...w, ...s.overrides[w.wo] }));
}

/**
 * Priority order (D51): active jobs numbered 1–N in the dragged order; on-hold jobs drop out of the numbering
 * and go to the bottom with "—". Delivered jobs are left out.
 */
export function rank(list: WorkOrder[], order: string[] | null): RankedWO[] {
  const active = list.filter((w) => !isDone(w.status));
  let live = active.filter((w) => w.flag !== "hold");
  if (order) {
    const at = (w: WorkOrder) => { const i = order.indexOf(w.wo); return i < 0 ? order.length + list.indexOf(w) : i; };
    live = [...live].sort((a, b) => at(a) - at(b));
  }
  const held = active.filter((w) => w.flag === "hold");
  return [...live.map((w, i) => ({ ...w, priority: String(i + 1) })), ...held.map((w) => ({ ...w, priority: "—" }))];
}

/** One WO with edits applied and its current priority, or undefined. */
export function useWorkOrder(id: string | undefined): RankedWO | undefined {
  const all = useWorkOrders();
  const { order } = useWOState();
  const w = all.find((x) => x.wo === id);
  if (!w) return undefined;
  return rank(all, order).find((x) => x.wo === id) ?? { ...w, priority: "—" };
}
