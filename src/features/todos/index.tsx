// My to-dos, full screen: the same private list as the dropdown, opened with its "Full screen" button.
import { Lock } from "lucide-react";
import type { ScreenOption } from "@/app/mockup";
import { usePersona } from "@/app/mockup";
import { Page } from "@/app/Shell";
import { PageHeader } from "@/ui";
import { AddRow, byDue } from "./parts";
import { useMyTodos } from "./store";
import { TodoList } from "./TodoButton";

function MyTodos() {
  const me = usePersona();
  const mine = useMyTodos(me.initials);
  const open = mine.filter((t) => !t.done).sort(byDue);
  return (
    <Page>
      <PageHeader
        title="My to-dos"
        meta={<span className="inline-flex items-center gap-1"><Lock size={12} strokeWidth={2} />Only you see these · {open.length} open</span>}
      />
      <div className="px-6 pb-10 pt-4">
        <section className="min-w-0 rounded-card border border-line bg-surface">
          <AddRow inline />
          <TodoList list={open} done={mine.filter((t) => t.done)} />
        </section>
      </div>
    </Page>
  );
}

export const todoOptions: ScreenOption[] = [{ id: "A", label: "Full screen", Component: MyTodos }];
