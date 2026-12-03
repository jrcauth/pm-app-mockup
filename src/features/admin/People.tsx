import { useState } from "react";
import type { Person } from "@/mock/data";
import { Avatar, Button, cx, Dialog, Field, Segmented, TextInput, useToast } from "@/ui";
import { GridRow, GridTable } from "./GridTable";

const COLS = "minmax(0,1.2fr) minmax(0,1fr) 110px 110px minmax(0,1.2fr) 80px 110px";
const ROLES = ["Engineer", "Manager", "Leadership", "Billing", "Super user"] as const;
type Role = (typeof ROLES)[number];

// People + roles (E1, D109). Deactivating keeps history; roles control what a person can do, not what they can see.
export function PeopleTab({ people, setPeople }: { people: Person[]; setPeople: (f: (p: Person[]) => Person[]) => void }) {
  const toast = useToast();
  const [adding, setAdding] = useState(false);

  const update = (login: string, patch: Partial<Person>, msg: string) => {
    const before = people.find((p) => p.login === login);
    if (!before) return;
    setPeople((ps) => ps.map((p) => (p.login === login ? { ...p, ...patch } : p)));
    toast.show(msg, () => setPeople((ps) => ps.map((p) => (p.login === login ? before : p))));
  };

  return (
    <>
      <div className="flex justify-end">
        <Button variant="primary" onClick={() => setAdding(true)}>+ Add person</Button>
      </div>
      <GridTable cols={COLS} minWidth={860} head={["Name", "Sign-in", "Role", "Department", "Time approved by", "Status", "Last sign-in"]}>
        {people.map((u) => (
          <GridRow key={u.login} cols={COLS} minHeight={36} className={u.active ? "text-ink" : "text-muted"}>
            <span className="flex min-w-0 items-center gap-2">
              <Avatar initials={u.initials} muted={!u.active} />
              <b className="ellipsis">{u.name}</b>
            </span>
            <span className="ellipsis text-small">{u.login}</span>
            <span className="relative -ml-1.5 inline-flex justify-self-start rounded-input hover:bg-mist">
              <select
                aria-label={`Role for ${u.name}`}
                value={u.role}
                onChange={(e) => update(u.login, { role: e.target.value }, `${u.name} is now ${e.target.value}`)}
                className="cursor-pointer appearance-none bg-transparent py-0.5 pl-1.5 pr-5 text-body text-inherit"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <span aria-hidden className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2">▾</span>
            </span>
            <span className="ellipsis">{u.department}</span>
            <span className="ellipsis">{u.approver}</span>
            <button
              type="button"
              title={u.active ? "Deactivate (keeps history)" : "Reactivate"}
              onClick={() => update(u.login, { active: !u.active }, u.active ? `Deactivated ${u.name} · history kept` : `Reactivated ${u.name}`)}
              className={cx(
                "h-5 justify-self-start rounded-full px-2 text-label font-semibold tracking-normal",
                u.active ? "bg-brand-tint text-brand" : "bg-sunken text-muted",
              )}
            >
              {u.active ? "Active" : "Inactive"}
            </button>
            <span className="text-small">{u.lastSignIn}</span>
          </GridRow>
        ))}
      </GridTable>
      <span className="text-small text-muted">Deactivating keeps a person's history. Everyone signed in can see hours; roles only control what a person can do.</span>
      <AddPersonDialog
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(p) => {
          setPeople((ps) => [...ps, p]);
          setAdding(false);
          toast.show(`Added ${p.name} · invite sent`, () => setPeople((ps) => ps.filter((x) => x.login !== p.login)));
        }}
      />
    </>
  );
}

function AddPersonDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (p: Person) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("Engineer");
  const [dept, setDept] = useState("Engineering");
  const [approver, setApprover] = useState("Beth Jordan");
  const [tried, setTried] = useState(false);
  const reset = () => { setName(""); setEmail(""); setRole("Engineer"); setDept("Engineering"); setApprover("Beth Jordan"); setTried(false); };
  const close = () => { reset(); onClose(); };
  const add = () => {
    if (!name.trim() || !email.trim()) { setTried(true); return; }
    const n = name.trim();
    onAdd({
      name: n,
      login: email.trim().split("@")[0],
      role,
      department: dept,
      approver,
      active: true,
      lastSignIn: "Invite sent",
      initials: n.split(/\s+/).map((x) => x[0]?.toUpperCase()).join("").slice(0, 2),
    });
    reset();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add a person"
      subtitle={<span className="text-small text-muted">They get an email to set a password. That's the only email the app sends.</span>}
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={add}>Add person</Button>
        </>
      }
    >
      <Field label="Name" required error={tried && !name.trim() ? "Needed to add a person." : undefined}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} invalid={tried && !name.trim()} autoFocus />
      </Field>
      <Field label="Email" required error={tried && !email.trim() ? "Needed to send the invite." : undefined}>
        <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={tried && !email.trim()} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="label-caps">Role</span>
        <Segmented size="sm" options={ROLES} value={role} onChange={setRole} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Department">
          <TextInput value={dept} onChange={(e) => setDept(e.target.value)} />
        </Field>
        <Field label="Time approved by">
          <TextInput value={approver} onChange={(e) => setApprover(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}
