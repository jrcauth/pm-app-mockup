// Personal to-dos (idea under review, 12/4). Each person's list is private: only the owner sees it.
// A to-do is text, a tick, an optional due date and sometimes a work order (linked automatically when it is
// added on a WO page). No assigning, no reports. Made-up sample data; lives in memory, a reload resets it.
// Called "to-dos", never "tasks": Task is already the time-entry term (glossary).
import { useSyncExternalStore } from "react";

export interface Todo {
  id: string;
  /** Initials of the person whose list it is on. */
  owner: string;
  text: string;
  /** Linked WO number; none = an internal to-do. */
  wo?: string;
  /** Days from today (Wed Dec 2 in the sample data); none = no date. */
  due?: number;
  done: boolean;
}

type Seed = [owner: string, text: string, wo?: string, due?: number, extra?: Partial<Todo>];
const SEED: Seed[] = [
  // Maya Kim, engineer
  ["MK", "Call Ridgeline about the wall heights", "E260412", -1],
  ["MK", "Fix receptor labels from the QC markup", "E260398", 0],
  ["MK", "Send the draft to the customer", "E260398", 1],
  ["MK", "Ask Ops when the CS-6 monitors are back", "E260372", 2],
  ["MK", "Expense report for the Pad 14 trip", undefined, 2],
  ["MK", "Check which terrain file the last run used", "E260412", undefined],
  ["MK", "Re-read the customer comments on the draft", "E260359", 5],
  ["MK", "Finish the dispersion modeling training module", undefined, 9],
  ["MK", "Clean up old model runs on the shared drive", undefined, undefined],
  ["MK", "Write up the barrier lesson for the team notes", undefined, undefined],
  ["MK", "Book the hotel for the Pad 14 site visit", undefined, -2, { done: true }],
  ["MK", "Reply to Mesa about the CS-2 date change", "E260391", -1, { done: true }],
  // Vince Romero, manager
  ["VR", "Follow up with Cobalt on the Bldg 2 scope", "E260415", 0],
  ["VR", "Assign the two new Cobalt requests", "E260416", 0],
  ["VR", "Approve last week's timesheets", undefined, 1],
  ["VR", "Draft the Q1 hiring note", undefined, 7],
  ["VR", "Update the onboarding checklist", undefined, undefined],
  // Everyone else gets a few so no list is empty
  ["HL", "Read the November engineering summary", undefined, 1],
  ["HL", "Plan the January team offsite", undefined, 12],
  ["KB", "Chase the Peak Gas PO number", "E260360", 0],
  ["KB", "Month-end close checklist", undefined, 3],
  ["JM", "Add the new General tasks to setup", undefined, 1],
  ["JM", "Turn off the old tracker login for Pat", undefined, 5],
  ["JO", "Order replacement mic cables", undefined, 1],
  ["JO", "Charge the spare batteries", undefined, 0],
];

let n = 0;
const nextId = () => `t${++n}`;
let todos: Todo[] = SEED.map(([owner, text, wo, due, extra]) => ({ id: nextId(), owner, text, wo, due, done: false, ...extra }));

const listeners = new Set<() => void>();
const set = (next: Todo[]) => { todos = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => todos;
export const useAllTodos = () => useSyncExternalStore(subscribe, snapshot, snapshot);

/** Your own list. Nobody else can read it. */
export const useMyTodos = (me: string) => useAllTodos().filter((t) => t.owner === me);

export function addTodo(t: Omit<Todo, "id" | "done">) {
  const todo = { ...t, id: nextId(), done: false };
  set([todo, ...todos]);
  return () => set(todos.filter((x) => x.id !== todo.id));
}

/** Patch a to-do; returns an undo function. */
export function patchTodo(id: string, patch: Partial<Todo>) {
  const prev = todos.find((t) => t.id === id);
  set(todos.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  return () => prev && set(todos.map((t) => (t.id === id ? prev : t)));
}

export function removeTodo(id: string) {
  const at = todos.findIndex((t) => t.id === id);
  const prev = todos[at];
  set(todos.filter((t) => t.id !== id));
  return () => { if (prev) { const next = [...todos]; next.splice(at, 0, prev); set(next); } };
}

