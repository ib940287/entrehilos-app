import { STAGES, type Stage } from "./constants";
import type { Order, OrderItem } from "./types";

export const ORDER_SELECT =
  "*, customers(id,name,phone,email,address,instagram), drops(name), order_items(*, products(name,sizes), team_members(name))";

export function orderTotal(o: Order) {
  return (o.order_items ?? []).reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
}
export function orderCost(o: Order) {
  return (o.order_items ?? []).reduce((s, i) => s + Number(i.unit_cost ?? 0) * i.qty, 0);
}
export function orderBalance(o: Order) {
  if (o.payment_status === "pagado" || o.payment_status === "cortesia") return 0;
  return Math.max(0, orderTotal(o) - Number(o.amount_paid));
}
/** La etapa del pedido = la etapa más atrasada de sus piezas. */
export function orderStage(o: Order): Stage {
  const items = o.order_items ?? [];
  if (!items.length) return "nuevo";
  const idx = Math.min(...items.map((i) => Math.max(0, STAGES.findIndex((s) => s.key === i.stage))));
  return STAGES[idx].key;
}
export function isDone(o: Order) {
  return orderStage(o) === "entregado";
}
export function itemTitle(i: OrderItem) {
  return [i.products?.name, i.design, i.size].filter(Boolean).join(" · ") || "Pieza";
}

export type Missing = { key: string; label: string; itemId?: string };

/** Qué datos le faltan a un pedido de clienta (para completarlos rápido). */
export function missingOf(o: Order): Missing[] {
  if (o.for_stock) return [];
  const out: Missing[] = [];
  const open = !isDone(o);
  const c = o.customers;
  if (!c) out.push({ key: "cliente", label: "Clienta" });
  else if (!c.phone && !c.instagram && !c.email) out.push({ key: "contacto", label: "Contacto de la clienta" });
  // El email es necesario para enviar la factura (los PR no llevan factura)
  if (open && c && !c.email && o.payment_status !== "cortesia") out.push({ key: "email", label: "Email de la clienta" });
  if (open && !o.due_date) out.push({ key: "fecha", label: "Fecha de entrega" });
  if (open && o.delivery_method === "pickup" && !o.pickup_point) out.push({ key: "lugar", label: "Lugar de retiro" });
  if (open && o.delivery_method === "delivery" && !o.address) out.push({ key: "direccion", label: "Dirección de envío" });
  const items = o.order_items ?? [];
  if (!items.length) out.push({ key: "piezas", label: "Piezas del pedido" });
  for (const i of items) {
    if (!i.product_id && !i.design) out.push({ key: "pieza", label: "Qué pieza es", itemId: i.id });
    if (!i.size && (i.products?.sizes?.length ?? 0) > 1) out.push({ key: "talla", label: "Talla", itemId: i.id });
    if (Number(i.unit_price) === 0 && o.payment_status !== "cortesia") out.push({ key: "precio", label: "Precio", itemId: i.id });
  }
  return out;
}
