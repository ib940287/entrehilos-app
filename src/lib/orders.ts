import { STAGES, type Stage } from "./constants";
import type { Order, OrderItem } from "./types";

export const ORDER_SELECT =
  "*, customers(id,name,phone,email,address), drops(name), order_items(*, products(name), team_members(name))";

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
