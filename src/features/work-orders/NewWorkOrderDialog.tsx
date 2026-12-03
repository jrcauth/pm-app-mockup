import { useState } from "react";
import { WO_TYPES, type WoType } from "@/mock/data";
import { Button, Dialog, Field, Segmented, TextArea, TextInput } from "@/ui";

// New work order (README §5, N52, D147). Starts at Request Received and lands in Unassigned.
export function NewWorkOrderDialog({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (id: string, another: boolean) => void }) {
  const [type, setType] = useState<WoType>("AMB");
  const [customer, setCustomer] = useState("");
  const [site, setSite] = useState("");
  const [scope, setScope] = useState("");
  const [tried, setTried] = useState(false);
  const id = "E260417";
  const reset = () => { setCustomer(""); setSite(""); setScope(""); setTried(false); };
  const submit = (another: boolean) => {
    if (!customer || !site || !scope) { setTried(true); return; }
    onCreate(id, another);
    reset();
  };
  return (
    <Dialog
      open={open}
      onClose={() => { reset(); onClose(); }}
      width={520}
      title={<span className="flex items-baseline gap-2.5">New work order <span className="text-small font-normal text-muted">{id} will be issued</span></span>}
      footer={
        <>
          <Button variant="ghost" onClick={() => { reset(); onClose(); }}>Cancel</Button>
          <Button variant="secondary" onClick={() => submit(true)}>Create + another</Button>
          <Button variant="primary" onClick={() => submit(false)}>Create</Button>
        </>
      }
    >
      <Field label="WO type" required>
        <Segmented options={WO_TYPES} value={type} onChange={setType} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Customer" required error={tried && !customer ? "Required" : undefined}>
          <TextInput list="customers" placeholder="Type to search; new names are saved" value={customer} onChange={(e) => setCustomer(e.target.value)} invalid={tried && !customer} autoFocus />
          <datalist id="customers">
            {["Ridgeline Energy", "Mesa Midstream", "Sagebrush Midstream", "Cobalt Data Center", "Juniper Basin Energy", "Peak Gas Operating"].map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>
        <Field label="Site" required error={tried && !site ? "Required" : undefined}>
          <TextInput placeholder="Type or pick a past site" value={site} onChange={(e) => setSite(e.target.value)} invalid={tried && !site} />
        </Field>
      </div>
      <Field label="Scope description" required error={tried && !scope ? "Required" : undefined}>
        <TextArea value={scope} onChange={(e) => setScope(e.target.value)} />
      </Field>
      <div className="flex flex-col gap-1 rounded-input bg-canvas px-3 py-2.5">
        <b className="text-ink">Optional now</b>
        <span className="text-small">Client due date · Industry (pre-fills from the customer's last job) · Phase · Contact · Assigned engineer</span>
      </div>
    </Dialog>
  );
}
