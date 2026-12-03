import { CUSTOMERS, DUPLICATES } from "@/mock/data";
import { Button, useToast, WheatCard } from "@/ui";
import { GridRow, GridTable } from "./GridTable";

export type Dupe = (typeof DUPLICATES)[number];
export type Customer = (typeof CUSTOMERS)[number];

const COLS = "minmax(0,1.4fr) 120px 80px 80px minmax(0,1fr)";

// Customers + sites (E2). No lists to maintain: names build themselves; merging fixes every past record.
export function CustomersTab({ dupes, setDupes, customers, setCustomers }: {
  dupes: Dupe[];
  setDupes: (f: (d: Dupe[]) => Dupe[]) => void;
  customers: Customer[];
  setCustomers: (f: (c: Customer[]) => Customer[]) => void;
}) {
  const toast = useToast();
  const drop = (d: Dupe) => setDupes((ds) => ds.filter((x) => x !== d));
  const restore = (d: Dupe) => setDupes((ds) => (ds.includes(d) ? ds : [...ds, d]));

  const merge = (d: Dupe) => {
    const moved = parseInt(d.bn, 10) || 0;
    const before = customers;
    drop(d);
    setCustomers((cs) => cs.map((c) => (c.name === d.a ? { ...c, wos: c.wos + moved } : c)));
    toast.show(`Merged “${d.b}” into “${d.a}” · ${d.bn} re-pointed`, () => { restore(d); setCustomers(() => before); });
  };
  const notSame = (d: Dupe) => {
    drop(d);
    toast.show(`Kept “${d.a}” and “${d.b}” apart`, () => restore(d));
  };

  return (
    <>
      {dupes.length > 0 && (
        <WheatCard
          title={<span className="label-caps text-[color:var(--holder-customer-fg)]">Possible duplicates · {dupes.length}</span>}
        >
          <div className="flex flex-col gap-2.5 pt-1">
            {dupes.map((d) => (
              <div key={d.b} className="flex flex-wrap items-center gap-3">
                <span className="text-ink"><b>{d.a}</b> <span className="text-muted">({d.an})</span></span>
                <span className="text-body">and</span>
                <span className="text-ink"><b>{d.b}</b> <span className="text-muted">({d.bn})</span></span>
                <span className="ml-auto flex items-center gap-3">
                  <Button size="sm" variant="primary" onClick={() => merge(d)}>Merge into “{d.a}”</Button>
                  <button type="button" onClick={() => notSame(d)} className="text-small text-muted hover:text-ink">Not the same</button>
                </span>
              </div>
            ))}
          </div>
        </WheatCard>
      )}
      <GridTable
        cols={COLS}
        className="max-w-[900px]"
        head={["Customer", "Industry (last)", <span className="block text-right">Sites</span>, <span className="block text-right">WOs</span>, "Last job"]}
      >
        {customers.map((c) => (
          <GridRow key={c.name} cols={COLS} className="text-ink">
            <b className="ellipsis">{c.name}</b>
            <span>{c.industry}</span>
            <span className="num">{c.sites}</span>
            <span className="num">{c.wos}</span>
            <span className="text-small text-muted">{c.last}</span>
          </GridRow>
        ))}
      </GridTable>
      <span className="text-small text-muted">
        There are no customer or site lists to maintain. Names build themselves as people type them on work orders. Merging fixes every past record in one step.
      </span>
    </>
  );
}
