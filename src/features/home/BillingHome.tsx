import { useNavigate } from "react-router-dom";
import { StatTile } from "@/ui";
import { useWorkOrders } from "@/features/work-order/store";
import { invoicesOf, useBilling } from "@/features/work-order/billing";
import { MEDIAN_DELIVERED_TO_INVOICED } from "./data";
import { Greeting, HomeBody } from "./parts";

/** Billing home: the counts, each opening the WO Log, where invoices are added and jobs closed in the row (D202). */
export function BillingHome() {
  const nav = useNavigate();
  const b = useBilling();
  const ready = useWorkOrders().filter((w) => w.status === "Delivered");
  const invoiced = ready.filter((w) => invoicesOf(w, b).length > 0);
  const open = () => nav("/work-orders?view=ready");
  return (
    <HomeBody>
      <Greeting title="Billing" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        <StatTile label="Delivered, not invoiced" value={ready.length - invoiced.length} cta="Open Ready to invoice →" onClick={open} />
        <StatTile label="Invoiced, not closed" value={invoiced.length} cta="Open Ready to invoice →" onClick={open} />
        <StatTile label="Median delivered → invoiced" value={MEDIAN_DELIVERED_TO_INVOICED} />
      </div>
    </HomeBody>
  );
}
