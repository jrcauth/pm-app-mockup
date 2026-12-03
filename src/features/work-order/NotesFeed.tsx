import { useState } from "react";
import type { WorkOrder } from "@/mock/data";
import { usePersona } from "@/app/mockup";
import { Avatar, cx } from "@/ui";
import { notesFor } from "./data";
import { addNote, useWOState } from "./store";

// Add box + comment feed. System events sit inline, muted, with a grey avatar (README §3). Candidate for src/ui CommentFeed.
export function NotesFeed({ w }: { w: WorkOrder }) {
  const me = usePersona();
  const { notes } = useWOState();
  const [text, setText] = useState("");
  const feed = [...(notes[w.wo] ?? []), ...notesFor(w)];
  const post = () => {
    if (!text.trim()) return;
    addNote(w.wo, { initials: me.initials, who: me.name, when: "Just now", text: text.trim(), system: false });
    setText("");
  };
  return (
    <div className="flex flex-col gap-2.5">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") post(); }}
        placeholder="Add a note…"
        className="h-[34px] w-full rounded-input border border-line-strong bg-surface px-3 text-body text-ink placeholder:text-muted focus:border-[1.5px] focus:border-brand focus:shadow-[0_0_0_3px_var(--success-bg)] focus:outline-none"
      />
      {feed.map((c, i) => (
        <div key={i} className="flex gap-2.5">
          <Avatar initials={c.initials} muted={c.system} />
          <div className="flex min-w-0 flex-col gap-px">
            <span className="text-small text-muted"><b className="text-ink">{c.who}</b> · {c.when}</span>
            <span className={cx(c.system ? "text-muted" : "text-ink")}>{c.text}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
