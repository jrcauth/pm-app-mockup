import type { ReactNode } from "react";
import type { WorkOrder } from "@/mock/data";
import { useActions } from "@/app/actions";
import { NextStepButton, holderTone, type Holder } from "@/ui";
import { loopOf, waysOut, type Way } from "./data";
import { FloatingMenu, MenuGroup, MenuOption } from "./FloatingMenu";

// The next step offers every allowed way out of the status (N82): a QC review can pass or come back with edits,
// a customer can approve or send comments. Forward first; a way back is marked ↩. Nothing moves by itself (D40):
// every choice opens the status change box (D171). The status picker stays for anything off the list.
export function NextSteps({ w, variant = "bar" }: { w: WorkOrder; variant?: "bar" | "cell" }) {
  const { moveTo } = useActions();
  if (w.flag === "hold" || !w.next) return null;
  const ways = waysOut(w);
  if (!ways.length) return null;
  const go = (x: Way) => moveTo(w, x.to);

  if (variant === "bar") {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {ways.map((x, i) => <NextStepButton key={x.to + x.label} primary={i === 0} back={x.back} label={x.label} title={`Move to ${x.to}`} onClick={() => go(x)} />)}
      </div>
    );
  }

  // In a list row there is room for one button: the forward step, and ▾ for the other ways out.
  const [first, ...rest] = ways;
  return (
    <span className="inline-flex min-w-0 items-center gap-0.5">
      <NextStepButton label={first.label} back={first.back} title={`Move to ${first.to}`} onClick={() => go(first)} />
      {rest.length > 0 && (
        <FloatingMenu
          width={250}
          trigger={(toggle, open) => (
            <button
              type="button"
              onClick={toggle}
              aria-label={`Other ways out of ${w.status}`}
              title="Other ways out"
              className={cx2("h-6 w-5 flex-none rounded-full text-small font-bold text-brand hover:bg-brand-tint", open && "bg-brand-tint")}
            >
              ▾
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuGroup>Or</MenuGroup>
              {rest.map((x) => (
                <MenuOption key={x.to + x.label} right={x.to === "Delivered" ? "Delivered" : undefined} onClick={() => { close(); go(x); }}>
                  <span className={x.back ? "text-slate" : "font-semibold text-brand"}>{x.back ? `↩ ${x.label}` : `${x.label} →`}</span>
                </MenuOption>
              ))}
            </>
          )}
        </FloatingMenu>
      )}
    </span>
  );
}

const cx2 = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

// Round chips (N84): from round 2 on, beside the status. QC 2 = the second review in this loop;
// Cust 2 = the customer has sent it back once on this job.
export function RoundChips({ w }: { w: WorkOrder }) {
  const qc = (w.qcRound ?? 0) >= 2 && loopOf(w.status) ? w.qcRound : 0;
  const cust = (w.custRound ?? 0) >= 2 ? w.custRound : 0;
  if (!qc && !cust) return null;
  return (
    <span className="inline-flex flex-none items-center gap-1">
      {!!qc && <Chip holder="QC" title={`${loopOf(w.status)} QC, round ${qc}`}>QC {qc}</Chip>}
      {!!cust && <Chip holder="Customer" title={`Customer round ${cust}: sent back ${cust - 1}× by the customer`}>Cust {cust}</Chip>}
    </span>
  );
}

function Chip({ holder, title, children }: { holder: Holder; title: string; children: ReactNode }) {
  const t = holderTone(holder);
  return (
    <span title={title} style={{ color: t.fg, borderColor: t.fg }} className="inline-flex h-[18px] items-center whitespace-nowrap rounded-[4px] border px-1 text-[11px] font-bold leading-none">
      {children}
    </span>
  );
}
