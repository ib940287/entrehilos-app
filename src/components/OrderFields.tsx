import { CHANNELS, PAYMENT_METHODS, PAYMENT_STATUS, PICKUP_POINTS } from "@/lib/constants";
import { todayISO } from "@/lib/format";
import type { Order } from "@/lib/types";
import { NewCustomerFields } from "./NewCustomerFields";

type Opt = { id: string; name: string };

export function OrderFields({ order, customers, drops, fee }: { order?: Order; customers: Opt[]; drops: Opt[]; fee?: number | null }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {order ? (
        <div className="md:col-span-2">
          <label className="label">Cliente</label>
          <input
            className="input"
            name="customer_name"
            list="customers-list"
            defaultValue={order.customers?.name ?? ""}
            placeholder="Nombre (si es nueva se crea sola)"
            required
          />
          <datalist id="customers-list">
            {customers.map((c) => <option key={c.id} value={c.name} />)}
          </datalist>
        </div>
      ) : (
        <NewCustomerFields />
      )}
      <div>
        <label className="label">Fecha del pedido</label>
        <input className="input" type="date" name="order_date" defaultValue={order?.order_date ?? todayISO()} />
      </div>
      <div>
        <label className="label">Fecha de entrega comprometida</label>
        <input className="input" type="date" name="due_date" defaultValue={order?.due_date ?? ""} />
      </div>
      <div>
        <label className="label">Drop</label>
        <select className="input" name="drop_id" defaultValue={order?.drop_id ?? ""}>
          <option value="">Custom / sin drop</option>
          {drops.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Canal</label>
        <select className="input" name="channel" defaultValue={order?.channel ?? "Instagram"}>
          {CHANNELS.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Entrega</label>
        <select className="input" name="delivery_method" defaultValue={order?.delivery_method ?? "pickup"}>
          <option value="pickup">Pickup</option>
          <option value="delivery">Delivery</option>
        </select>
      </div>
      <div>
        <label className="label">Punto de pickup</label>
        <input className="input" name="pickup_point" list="pickup-list" defaultValue={order?.pickup_point ?? ""} />
        <datalist id="pickup-list">{PICKUP_POINTS.map((p) => <option key={p} value={p} />)}</datalist>
      </div>
      <div className={order ? "md:col-span-2" : ""}>
        <label className="label">Dirección (delivery)</label>
        <input className="input" name="address" defaultValue={order?.address ?? ""} />
      </div>
      {!order && (
        <div>
          <label className="label">Cobro del envío ($, solo delivery: ciudad $5 · interior $10)</label>
          <input className="input" name="delivery_fee" inputMode="decimal" defaultValue={fee ? String(fee) : ""} />
        </div>
      )}
      <div>
        <label className="label">Pago</label>
        <select className="input" name="payment_status" defaultValue={order?.payment_status ?? "pendiente"}>
          {PAYMENT_STATUS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Método de pago</label>
        <select className="input" name="payment_method" defaultValue={order?.payment_method ?? ""}>
          <option value="">—</option>
          {PAYMENT_METHODS.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Monto cobrado ($)</label>
        <input className="input" name="amount_paid" inputMode="decimal" defaultValue={order?.amount_paid ?? ""} placeholder="0.00" />
      </div>
      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <input type="checkbox" name="urgent" defaultChecked={order?.urgent} className="h-4 w-4 accent-fucsia" />
        Marcar como urgente
      </label>
      <div className="md:col-span-2">
        <label className="label">Notas</label>
        <textarea className="input" name="notes" rows={2} defaultValue={order?.notes ?? ""} />
      </div>
    </div>
  );
}
