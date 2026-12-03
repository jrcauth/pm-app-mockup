import { MY_WEEK } from "@/mock/data";

// Maya's week as flat entries, so the phone frames can share and add to it.
export interface Entry { id: number; day: number; wo: string; task: string; sub: string; hours: number; note?: string }

export const DAYS = [
  { k: "M", label: "Mon, Nov 30" },
  { k: "T", label: "Tue, Dec 1" },
  { k: "W", label: "Wed, Dec 2" },
  { k: "T", label: "Thu, Dec 3" },
  { k: "F", label: "Fri, Dec 4" },
];
export const TODAY = 2;
export const PTO_DAYS = [4];
export const AVAILABLE = 32; // 40 h less Friday's PTO (N21)

let next = 1;
export const newId = () => next++;

export const START_ENTRIES: Entry[] = MY_WEEK.flatMap((g) =>
  g.lines.flatMap((l) =>
    l.hours.slice(0, 5).flatMap((h, day) =>
      typeof h === "number" ? [{ id: newId(), day, wo: g.wo, task: l.task, sub: l.sub, hours: h, note: l.note }] : [],
    ),
  ),
);

export const sum = (es: Entry[]) => es.reduce((a, e) => a + e.hours, 0);
export const fmtH = (n: number) => String(n).replace(/^0\./, ".");
