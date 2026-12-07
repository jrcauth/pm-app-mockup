// Each person's week under review. REVIEW_WEEK is Maya's; others reuse it with hours scaled to their bucket totals.
import { toQuarter } from "@/ui";
import { APPROVAL_CHECKS, REVIEW_WEEK, type ApprovalPerson } from "@/mock/data";
import { fromMock, isGeneral, lineTotal, num, sum, type Week, type WeekGroup, type WeekLine } from "@/features/time/week";

type Bucket = "in" | "oos" | "gen";
const bucketOf = (g: WeekGroup, l: WeekLine): Bucket => (isGeneral(g) ? "gen" : l.oos ? "oos" : "in");

export function buildWeek(p: ApprovalPerson): Week {
  const base = fromMock(REVIEW_WEEK);
  if (p.total === 0) return { groups: [], off: base.off, offHours: base.offHours };

  // Keep as many flags as the person has "to check"; the General one first.
  const keepFlag = (g: WeekGroup) => p.toCheck >= 2 || (p.toCheck === 1 && isGeneral(g));
  const groups = base.groups.map((g) => ({ ...g, lines: g.lines.map((l) => ({ ...l, hours: [...l.hours], flagged: !!l.flagged && keepFlag(g) })) }));

  const target: Record<Bucket, number> = { in: p.wo - p.oos, oos: p.oos, gen: p.general };
  (Object.keys(target) as Bucket[]).forEach((b) => {
    const lines = groups.flatMap((g) => g.lines.filter((l) => bucketOf(g, l) === b));
    const fixed = lines.filter((l) => l.flagged); // flagged lines keep their hours so the check text stays true
    const scal = lines.filter((l) => !l.flagged);
    const want = target[b] - sum(fixed.map(lineTotal));
    const have = sum(scal.map(lineTotal));
    const f = have ? want / have : 0;
    for (const l of scal) l.hours = l.hours.map((h) => (typeof h === "number" ? toQuarter(h * f) : h));
    // Push the rounding difference onto the biggest cell so bucket totals match the list.
    const diff = want - sum(scal.map(lineTotal));
    if (diff) {
      let bestLine: WeekLine | undefined;
      let bestDay = -1;
      for (const l of scal) {
        for (let d = 0; d < l.hours.length; d++) {
          const h = l.hours[d];
          if (typeof h === "number" && (!bestLine || h > num(bestLine.hours[bestDay]))) { bestLine = l; bestDay = d; }
        }
      }
      if (bestLine) bestLine.hours[bestDay] = num(bestLine.hours[bestDay]) + diff;
    }
  });

  return {
    off: base.off, offHours: base.offHours,
    groups: groups
      .map((g) => ({ ...g, lines: g.lines.map((l) => ({ ...l, hours: l.hours.map((h) => (h === 0 ? "" : h)) })).filter((l) => lineTotal(l) > 0) }))
      .filter((g) => g.lines.length),
  };
}

export interface Check { text: string; action: string; gi: number; li: number; general: boolean }

/** Flags on the week → prompts in "Check before approving". General for a customer with an open WO, hours on a Delivered WO. */
export function checksFor(w: Week): Check[] {
  const out: Check[] = [];
  w.groups.forEach((g, gi) => g.lines.forEach((l, li) => {
    if (!l.flagged) return;
    const c = isGeneral(g) ? APPROVAL_CHECKS[0] : APPROVAL_CHECKS[1];
    out.push({ ...c, gi, li, general: isGeneral(g) });
  }));
  return out;
}
