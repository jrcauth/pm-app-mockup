import { useState } from "react";
import type { ScreenOption } from "@/app/mockup";
import { useToast } from "@/ui";
import { BottomBar, PhoneFrame, type PhoneView } from "./Frame";
import { START_ENTRIES, type Entry } from "./entries";
import { MyWork } from "./MyWork";
import { LogDay } from "./LogDay";
import { WoSheet } from "./WoSheet";

// Phone (README §11, D84): the same app in a phone browser. Three frames side by side, no app shell.
// Each frame's bottom bar switches that frame between views; the entries are shared, so logging time moves the pace bar.

const FRAMES: { label: string; time: string; view: PhoneView }[] = [
  { label: "My work", time: "8:14", view: "work" },
  { label: "Log time · day", time: "4:51", view: "time" },
  { label: "Status change on a WO", time: "11:02", view: "wo" },
];

function Screen({ initial, entries, setEntries }: { initial: PhoneView; entries: Entry[]; setEntries: (f: (e: Entry[]) => Entry[]) => void }) {
  const toast = useToast();
  const [view, setView] = useState<PhoneView>(initial);
  return (
    <>
      {view === "work" && <MyWork entries={entries} />}
      {view === "time" && <LogDay entries={entries} setEntries={setEntries} />}
      {view === "wo" && <WoSheet />}
      <BottomBar
        active={view}
        onPick={(v) => (v === "search" ? toast.show("Search finds a WO#, customer or site") : setView(v))}
      />
    </>
  );
}

function Phone() {
  const [entries, setEntries] = useState<Entry[]>(START_ENTRIES);
  return (
    <div className="flex min-h-0 flex-1 flex-wrap content-start items-start justify-center gap-8 overflow-auto bg-sunken p-7">
      {FRAMES.map((f) => (
        <PhoneFrame key={f.view} label={f.label} time={f.time}>
          <Screen initial={f.view} entries={entries} setEntries={setEntries} />
        </PhoneFrame>
      ))}
    </div>
  );
}

export const phoneOptions: ScreenOption[] = [{ id: "A", label: "As handed off", Component: Phone }];
